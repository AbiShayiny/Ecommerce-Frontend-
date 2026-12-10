import { beforeEach,describe,expect,it } from 'vitest';
import type { SupplierOrderDetails } from '../../../../core/api/supplier-orders-api';
import { CommittedOperationReceipt,PendingOperation } from '../../../../core/services/operation-recovery';
import { CollectionConfirmationAdapter,CollectionConfirmationCoordinator,CollectionConfirmationResult } from './collection-confirmation-coordinator';

const id='11111111-1111-4111-8111-111111111111';

function setup(){
 let session:{userId:string;version:number;supplier:boolean}|null={userId:'synthetic-supplier',version:1,supplier:true};
 const values=new Map<string,string>();
 const order:SupplierOrderDetails={orderId:id,total:25,currency:'LKR',orderPaymentState:2,payment:{method:2,status:3,amountDue:25,confirmedAtUtc:null},items:[],createdAtUtc:null,fulfillmentProgress:'ReadyForCollection',preparingAtUtc:null,readyAtUtc:null,collectedAtUtc:null};
 let mockedReceipt:CommittedOperationReceipt<CollectionConfirmationResult>|null=null;
 let onConfirm:(operation:PendingOperation)=>void|Promise<void>=()=>{};
 let lockHeld=false;
 const calls={confirm:[] as PendingOperation[],receipt:[] as string[]};
 const adapter:CollectionConfirmationAdapter={
  session:()=>session,
  readOwned:async()=>order,
  confirm:async(_orderId,operation)=>{calls.confirm.push(operation);await onConfirm(operation);},
  receipt:async operationId=>{calls.receipt.push(operationId);return mockedReceipt;},
  locks:{request:((_name:unknown,_options:unknown,callback:(lock:Lock|null)=>unknown)=>{if(lockHeld)return callback(null);lockHeld=true;try{return Promise.resolve(callback({} as Lock)).finally(()=>lockHeld=false);}catch(error){lockHeld=false;throw error;}}) as LockManager['request']},
  storage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value);},removeItem:key=>{values.delete(key);}},
  operationId:()=>id
 };
 return {
  coordinator:new CollectionConfirmationCoordinator(adapter),adapter,order,calls,values,
  setReceipt(value:CommittedOperationReceipt<CollectionConfirmationResult>|null){mockedReceipt=value;},
  onConfirm(value:(operation:PendingOperation)=>void|Promise<void>){onConfirm=value;},
  switchAccount(){session={userId:'other-supplier',version:2,supplier:true};}
 };
}

function committed(operation:PendingOperation):CommittedOperationReceipt<CollectionConfirmationResult>{
 return {...operation,status:'committed',result:{orderId:id,confirmation:'PendingSecureHandoverVerification'}};
}

describe('mock Supplier collection confirmation recovery',()=>{
 let f:ReturnType<typeof setup>;
 beforeEach(()=>{f=setup();});

 it('binds the Supplier, session, target, action, intent and operation ID to a mock receipt',async()=>{
  f.onConfirm(operation=>f.setReceipt(committed(operation)));
  expect(await f.coordinator.execute(id)).toBe('recorded');
  expect(f.calls.confirm).toHaveLength(1);
  expect(f.calls.confirm[0]).toMatchObject({actorId:'synthetic-supplier',sessionVersion:1,targetId:id,action:'supplier-collection-confirmation',expectedVersion:null,operationId:id});
  expect(f.calls.confirm[0].fingerprint).toMatch(/^[0-9a-f]{64}$/);
  expect(f.calls.receipt).toEqual([id]);
  expect(f.values.size).toBe(0);
 });

 it('retains uncertainty after a lost response and recovers the receipt without replay',async()=>{
  f.onConfirm(()=>{throw new Error('mock response lost');});
  expect(await f.coordinator.execute(id)).toBe('unresolved');
  const key=`bidlify-collection-confirmation:synthetic-supplier:${id}`;
  const marker=JSON.parse(f.values.get(key)!) as PendingOperation;
  expect(await f.coordinator.execute(id)).toBe('unresolved');
  expect(f.calls.confirm).toHaveLength(1);
  f.setReceipt(committed(marker));
  expect(await f.coordinator.execute(id)).toBe('recorded');
  expect(f.calls.confirm).toHaveLength(1);
  expect(f.values.has(key)).toBe(false);
 });

 it('rejects a receipt with conflicting operation ownership and retains the marker',async()=>{
  f.onConfirm(operation=>f.setReceipt({...committed(operation),actorId:'other-supplier'}));
  expect(await f.coordinator.execute(id)).toBe('unresolved');
  expect(f.values.size).toBe(1);
  expect(await f.coordinator.execute(id)).toBe('unresolved');
  expect(f.calls.confirm).toHaveLength(1);
 });

 it('does not treat a collected or handover-verified claim as a valid mock receipt',async()=>{
  f.onConfirm(operation=>f.setReceipt({...committed(operation),result:{orderId:id,confirmation:'Collected' as 'PendingSecureHandoverVerification'}}));
  expect(await f.coordinator.execute(id)).toBe('unresolved');
  expect(f.values.size).toBe(1);
 });

 it('blocks concurrent duplicate confirmations while the first mock request is in flight',async()=>{
  let entered!:()=>void;
  let release!:()=>void;
  const started=new Promise<void>(resolve=>entered=resolve);
  const gate=new Promise<void>(resolve=>release=resolve);
  f.onConfirm(async()=>{entered();await gate;});
  const first=f.coordinator.execute(id);
  await started;
  expect(await f.coordinator.execute(id)).toBe('busy');
  release();
  expect(await first).toBe('unresolved');
  expect(f.calls.confirm).toHaveLength(1);
 });

 it('keeps stale-session responses unresolved for the original Supplier',async()=>{
  f.onConfirm(operation=>{f.setReceipt(committed(operation));f.switchAccount();});
  expect(await f.coordinator.execute(id)).toBe('session-changed');
  expect(f.values.size).toBe(1);
 });

 it('preserves owned, paid, amount-matched, ready-for-collection eligibility',async()=>{
  f.order.fulfillmentProgress='Preparing';
  expect(await f.coordinator.execute(id)).toBe('rejected');
  f.order.fulfillmentProgress='ReadyForCollection';
  f.order.payment!.status=2;
  expect(await f.coordinator.execute(id)).toBe('rejected');
  f.order.payment!.status=3;
  f.order.payment!.amountDue=24;
  expect(await f.coordinator.execute(id)).toBe('rejected');
  f.adapter.readOwned=async()=>null;
  expect(await f.coordinator.execute(id)).toBe('rejected');
  expect(f.calls.confirm).toHaveLength(0);
 });
});
