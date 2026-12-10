import { beforeEach, describe, expect, it } from 'vitest';
import { CommittedOperationReceipt, PendingOperation } from '../../../../core/services/operation-recovery';
import { PaymentReferenceAdapter, PaymentReferenceRecoveryCoordinator, PaymentReferenceResult } from './payment-reference-recovery-coordinator';

const ORDER_ID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OPERATION_ID='11111111-1111-4111-8111-111111111111';

function memoryStorage():Storage {
  const values=new Map<string,string>();
  return {
    get length(){return values.size;},
    clear(){values.clear();},
    getItem(key:string){return values.get(key)??null;},
    key(index:number){return [...values.keys()][index]??null;},
    removeItem(key:string){values.delete(key);},
    setItem(key:string,value:string){values.set(key,String(value));}
  } as Storage;
}

function makeHarness(){
  const storage=memoryStorage();
  let currentSession:{userId:string;version:number;buyer:boolean}|null={userId:'synthetic-buyer',version:4,buyer:true};
  let receipt:CommittedOperationReceipt<PaymentReferenceResult>|null=null;
  let afterSubmit:(operation:PendingOperation)=>void|Promise<void>=()=>{};
  let lockHeld=false;
  const calls={submit:[] as PendingOperation[],receipt:[] as string[]};
  const adapter:PaymentReferenceAdapter={
    session:()=>currentSession,
    readOwned:async orderId=>({orderId,orderPaymentState:'AwaitingPayment',currency:'LKR',payment:{method:'OnlinePaymentAndCollect',status:'Unpaid',amountDue:25.5},total:25.5}),
    submit:async(_orderId,_reference,operation)=>{calls.submit.push(operation);await afterSubmit(operation);},
    receipt:async operationId=>{calls.receipt.push(operationId);return receipt;},
    locks:{request:((_name:unknown,_options:unknown,callback:(lock:Lock|null)=>unknown)=>{if(lockHeld)return callback(null);lockHeld=true;try{return Promise.resolve(callback({} as Lock)).finally(()=>lockHeld=false);}catch(error){lockHeld=false;throw error;}}) as LockManager['request']},
    storage,
    operationId:()=>OPERATION_ID
  };
  return {
    coordinator:new PaymentReferenceRecoveryCoordinator(adapter),storage,calls,
    setReceipt(value:CommittedOperationReceipt<PaymentReferenceResult>|null){receipt=value;},
    setSession(value:typeof currentSession){currentSession=value;},
    onSubmit(value:(operation:PendingOperation)=>void|Promise<void>){afterSubmit=value;}
  };
}

function committed(operation:PendingOperation):CommittedOperationReceipt<PaymentReferenceResult>{
  return {...operation,status:'committed',result:{orderId:ORDER_ID,status:'PendingSupplierVerification',amountDue:25.5,currency:'LKR'}};
}

describe('Buyer payment reference recovery coordinator (synthetic adapter)',()=>{
  let harness:ReturnType<typeof makeHarness>;
  beforeEach(()=>{harness=makeHarness();});

  it('submits once, accepts only the matching mock receipt, and clears the marker',async()=>{
    harness.onSubmit(operation=>harness.setReceipt(committed(operation)));
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('submitted');
    expect(harness.calls.submit).toHaveLength(1);
    expect(harness.calls.receipt).toEqual([OPERATION_ID]);
    expect(harness.storage.getItem(`bidlify-payment-reference:synthetic-buyer:${ORDER_ID}`)).toBeNull();
    expect(harness.calls.submit[0].fingerprint).toMatch(/^[0-9a-f]{64}$/);
  });

  it('retains uncertainty after a lost response and recovers a matching receipt without replay',async()=>{
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('unresolved');
    const key=`bidlify-payment-reference:synthetic-buyer:${ORDER_ID}`;
    const marker=JSON.parse(harness.storage.getItem(key)!) as PendingOperation;
    expect(marker.operationId).toBe(OPERATION_ID);
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('unresolved');
    expect(harness.calls.submit).toHaveLength(1);
    harness.setReceipt(committed(marker));
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('submitted');
    expect(harness.calls.submit).toHaveLength(1);
    expect(harness.storage.getItem(key)).toBeNull();
  });

  it('does not bypass a legacy marker written with different GUID casing',async()=>{
    const legacyKey=`bidlify-payment-reference:synthetic-buyer:${ORDER_ID.toUpperCase()}`;
    harness.storage.setItem(legacyKey,'legacy-uncertain');
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('unresolved');
    expect(harness.calls.submit).toHaveLength(0);
    expect(harness.storage.getItem(legacyKey)).toBe('legacy-uncertain');
  });

  it('rejects mismatched receipts while preserving the uncertainty marker',async()=>{
    harness.onSubmit(operation=>harness.setReceipt({...committed(operation),actorId:'different-buyer'}));
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('unresolved');
    expect(harness.storage.getItem(`bidlify-payment-reference:synthetic-buyer:${ORDER_ID}`)).not.toBeNull();
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('unresolved');
    expect(harness.calls.submit).toHaveLength(1);
  });

  it('binds retries to the original intent and never replays a different reference',async()=>{
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('unresolved');
    expect(await harness.coordinator.execute(ORDER_ID,'other-reference')).toBe('unresolved');
    expect(harness.calls.submit).toHaveLength(1);
    expect(harness.storage.getItem(`bidlify-payment-reference:synthetic-buyer:${ORDER_ID}`)).not.toBeNull();
  });

  it('blocks a concurrent duplicate while the first mock submission is in flight',async()=>{
    let entered!:()=>void;
    let release!:()=>void;
    const started=new Promise<void>(resolve=>entered=resolve);
    const gate=new Promise<void>(resolve=>release=resolve);
    harness.onSubmit(async()=>{entered();await gate;});
    const first=harness.coordinator.execute(ORDER_ID,'bank-ref-123');
    await started;
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('busy');
    release();
    expect(await first).toBe('unresolved');
    expect(harness.calls.submit).toHaveLength(1);
  });

  it('does not accept or clear a receipt after the account session changes',async()=>{
    harness.onSubmit(operation=>{harness.setReceipt(committed(operation));harness.setSession({userId:'other-buyer',version:1,buyer:true});});
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('session-changed');
    expect(harness.storage.getItem(`bidlify-payment-reference:synthetic-buyer:${ORDER_ID}`)).not.toBeNull();
  });

  it('rejects ineligible orders before writing a marker or dispatching',async()=>{
    const adapterOrder=harness.coordinator as unknown as {adapter:PaymentReferenceAdapter};
    adapterOrder.adapter.readOwned=async orderId=>({orderId,orderPaymentState:'Paid',currency:'LKR',payment:{method:'OnlinePaymentAndCollect',status:'Unpaid',amountDue:25.5},total:25.5});
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('rejected');
    expect(harness.calls.submit).toHaveLength(0);
    expect(harness.storage.getItem(`bidlify-payment-reference:synthetic-buyer:${ORDER_ID}`)).toBeNull();
  });

  it('rejects malformed order IDs and non-finite or negative amounts before dispatch',async()=>{
    expect(await harness.coordinator.execute('9223372036854775807','reference')).toBe('rejected');
    const adapterOrder=harness.coordinator as unknown as {adapter:PaymentReferenceAdapter};
    adapterOrder.adapter.readOwned=async orderId=>({orderId,orderPaymentState:'AwaitingPayment',currency:'LKR',payment:{method:1,status:1,amountDue:-1},total:-1});
    expect(await harness.coordinator.execute(ORDER_ID,'reference')).toBe('rejected');
    expect(harness.calls.submit).toHaveLength(0);
  });

  it('does not treat a receipt for a different target as authoritative',async()=>{
    harness.onSubmit(operation=>harness.setReceipt({...committed(operation),result:{orderId:'different-order',status:'PendingSupplierVerification',amountDue:25.5,currency:'LKR'}}));
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('unresolved');
    expect(harness.storage.getItem(`bidlify-payment-reference:synthetic-buyer:${ORDER_ID}`)).not.toBeNull();
  });

  it.each([{amountDue:26,currency:'LKR'},{amountDue:25.5,currency:'USD'}])('keeps a mismatched amount or currency unresolved',async mismatch=>{
    harness.onSubmit(operation=>harness.setReceipt({...committed(operation),result:{...committed(operation).result,...mismatch}}));
    expect(await harness.coordinator.execute(ORDER_ID,'bank-ref-123')).toBe('unresolved');
    expect(harness.storage.getItem(`bidlify-payment-reference:synthetic-buyer:${ORDER_ID}`)).not.toBeNull();
    expect(harness.calls.submit).toHaveLength(1);
  });
});
