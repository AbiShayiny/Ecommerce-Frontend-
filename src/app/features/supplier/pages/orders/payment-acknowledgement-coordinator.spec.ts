import { beforeEach,describe,expect,it,vi } from 'vitest';
import type { SupplierOrderDetails } from '../../../../core/api/supplier-orders-api';
import { CommittedOperationReceipt,PendingOperation } from '../../../../core/services/operation-recovery';
import { PaymentAcknowledgementAdapter,PaymentAcknowledgementCoordinator,PaymentAcknowledgementResult } from './payment-acknowledgement-coordinator';

const id='11111111-1111-4111-8111-111111111111';

function setup(){
 let session:{userId:string;version:number;supplier:boolean}|null={userId:'synthetic-supplier',version:1,supplier:true};
 const values=new Map<string,string>();
 const order:SupplierOrderDetails={orderId:id,total:25,currency:'LKR',orderPaymentState:1,payment:{method:1,status:2,amountDue:25,confirmedAtUtc:null},items:[],createdAtUtc:null,fulfillmentProgress:'Received',preparingAtUtc:null,readyAtUtc:null,collectedAtUtc:null};
 let mockedReceipt:CommittedOperationReceipt<PaymentAcknowledgementResult>|null=null;
 let onAcknowledge:(operation:PendingOperation)=>void|Promise<void>=()=>{};
 let lockHeld=false;
 const calls={acknowledge:[] as PendingOperation[],receipt:[] as string[]};
 const adapter:PaymentAcknowledgementAdapter={
  session:()=>session,
  readOwned:async()=>order,
  acknowledge:async(_orderId,_input,operation)=>{calls.acknowledge.push(operation);await onAcknowledge(operation);},
  receipt:async operationId=>{calls.receipt.push(operationId);return mockedReceipt;},
  locks:{request:((_name:unknown,_options:unknown,callback:(lock:Lock|null)=>unknown)=>{if(lockHeld)return callback(null);lockHeld=true;try{return Promise.resolve(callback({} as Lock)).finally(()=>lockHeld=false);}catch(error){lockHeld=false;throw error;}}) as LockManager['request']},
  storage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value);},removeItem:key=>{values.delete(key);}},
  operationId:()=>id
 };
 return {
  coordinator:new PaymentAcknowledgementCoordinator(adapter),adapter,order,calls,values,
  setReceipt(value:CommittedOperationReceipt<PaymentAcknowledgementResult>|null){mockedReceipt=value;},
  onAcknowledge(value:(operation:PendingOperation)=>void|Promise<void>){onAcknowledge=value;},
  switchAccount(){session={userId:'other-supplier',version:2,supplier:true};}
 };
}

function committed(operation:PendingOperation):CommittedOperationReceipt<PaymentAcknowledgementResult>{
 return {...operation,status:'committed',result:{orderId:id,acknowledgement:'AcknowledgementRecorded',receivedAmount:25,currency:'LKR'}};
}

describe('mock Supplier payment acknowledgement recovery',()=>{
 let f:ReturnType<typeof setup>;
 beforeEach(()=>{f=setup();});

 it('binds the exact Supplier, session, order and amount intent and accepts an acknowledgement receipt only',async()=>{
  f.onAcknowledge(operation=>f.setReceipt(committed(operation)));
  expect(await f.coordinator.execute(id,25)).toBe('acknowledged');
  expect(f.calls.acknowledge).toHaveLength(1);
  expect(f.calls.acknowledge[0]).toMatchObject({actorId:'synthetic-supplier',sessionVersion:1,targetId:id,action:'supplier-payment-acknowledgement',expectedVersion:null,operationId:id});
  expect(f.calls.acknowledge[0].fingerprint).toMatch(/^[0-9a-f]{64}$/);
  expect(f.values.size).toBe(0);
  expect(f.calls.receipt).toEqual([id]);
 });

 it('retains uncertainty after a lost response and recovers without replaying the acknowledgement',async()=>{
  f.onAcknowledge(()=>{throw new Error('mock response lost');});
  expect(await f.coordinator.execute(id,25)).toBe('unresolved');
  const key=`bidlify-payment-ack:synthetic-supplier:${id}`;
  const marker=JSON.parse(f.values.get(key)!) as PendingOperation;
  expect(marker.operationId).toBe(id);
  expect(await f.coordinator.execute(id,25)).toBe('unresolved');
  expect(f.calls.acknowledge).toHaveLength(1);
  f.setReceipt(committed(marker));
  expect(await f.coordinator.execute(id,25)).toBe('acknowledged');
  expect(f.calls.acknowledge).toHaveLength(1);
  expect(f.values.has(key)).toBe(false);
 });

 it('rejects mismatched receipts and preserves the uncertainty marker',async()=>{
  f.onAcknowledge(operation=>f.setReceipt({...committed(operation),actorId:'other-supplier'}));
  expect(await f.coordinator.execute(id,25)).toBe('unresolved');
  expect(f.values.size).toBe(1);
  expect(await f.coordinator.execute(id,25)).toBe('unresolved');
  expect(f.calls.acknowledge).toHaveLength(1);
 });

 it('rejects a conflicting amount intent without replaying a pending operation',async()=>{
  f.onAcknowledge(()=>{throw new Error('uncertain');});
  expect(await f.coordinator.execute(id,25)).toBe('unresolved');
  expect(await f.coordinator.execute(id,24)).toBe('unresolved');
  expect(f.calls.acknowledge).toHaveLength(1);
 });

 it('keeps a pending acknowledgement unresolved if the current amount due changes',async()=>{
  f.onAcknowledge(()=>{throw new Error('uncertain');});
  expect(await f.coordinator.execute(id,25)).toBe('unresolved');
  const marker=JSON.parse([...f.values.values()][0]) as PendingOperation;
  f.setReceipt(committed(marker));
  f.order.total=26; f.order.payment!.amountDue=26;
  expect(await f.coordinator.execute(id,25)).toBe('unresolved');
  expect(f.values.size).toBe(1); expect(f.calls.acknowledge).toHaveLength(1);
 });

 it('blocks concurrent duplicate dispatches while the first acknowledgement is in flight',async()=>{
  let entered!:()=>void;
  let release!:()=>void;
  const started=new Promise<void>(resolve=>entered=resolve);
  const gate=new Promise<void>(resolve=>release=resolve);
  f.onAcknowledge(async()=>{entered();await gate;});
  const first=f.coordinator.execute(id,25);
  await started;
  expect(await f.coordinator.execute(id,25)).toBe('busy');
  release();
  expect(await first).toBe('unresolved');
  expect(f.calls.acknowledge).toHaveLength(1);
 });

 it('does not accept a response after the Supplier session changes',async()=>{
  f.onAcknowledge(operation=>{f.setReceipt(committed(operation));f.switchAccount();});
  expect(await f.coordinator.execute(id,25)).toBe('session-changed');
  expect(f.values.size).toBe(1);
 });

 it('preserves payment eligibility and exact amount validation before dispatch',async()=>{
  expect(await f.coordinator.execute(id,24)).toBe('rejected');
  f.order.payment!.status=3;
  expect(await f.coordinator.execute(id,25)).toBe('rejected');
  f.adapter.readOwned=async()=>null;
  expect(await f.coordinator.execute(id,25)).toBe('rejected');
  expect(f.calls.acknowledge).toHaveLength(0);
 });
});
