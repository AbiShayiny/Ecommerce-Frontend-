import type { SupplierOrderDetails } from '../../../../core/api/supplier-orders-api';
import { validOrderId } from '../../../../core/api/order-id';
import { clearPending, CommittedOperationReceipt, operationFingerprint, PendingOperation, readPending, receiptMatches, validOperationId, writePending } from '../../../../core/services/operation-recovery';

export const COLLECTION_CONFIRMATION_LOCK='bidlify-collection-confirmation-v1';

export interface CollectionConfirmationResult {
 orderId:string;
 confirmation:'PendingSecureHandoverVerification';
}
export interface CollectionReceiptIntent { amountDue:number; currency:string; method:number|string; status:number|string; }

// Synthetic adapter boundary only. This receipt records a mock request; it does not verify collection or secure handover.
export interface CollectionConfirmationAdapter {
 session():{userId:string;version:number;supplier:boolean}|null;
 readOwned(orderId:string):Promise<SupplierOrderDetails|null>;
 confirm(orderId:string,operation:PendingOperation,intent:CollectionReceiptIntent):Promise<void>;
 receipt(operationId:string,marker:PendingOperation,intent:CollectionReceiptIntent):Promise<CommittedOperationReceipt<CollectionConfirmationResult>|null>;
 locks:Pick<LockManager,'request'>;
 storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
 operationId():string;
}

export class CollectionConfirmationCoordinator {
 constructor(private readonly adapter:CollectionConfirmationAdapter){}

 async execute(orderId:string):Promise<'recorded'|'rejected'|'unresolved'|'busy'|'session-changed'> {
  const session=this.adapter.session();
  if(!session?.supplier||!session.userId||!validOrderId(orderId))return 'rejected';
  const current=()=>{const now=this.adapter.session();return !!now&&now.supplier&&now.userId===session.userId&&now.version===session.version;};
  const normalizedOrderId=orderId.toLowerCase();
  const key=`bidlify-collection-confirmation:${session.userId}:${normalizedOrderId}`;

  try {
   return await this.adapter.locks.request(COLLECTION_CONFIRMATION_LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
    if(!lock)return 'busy';
    if(!current())return 'session-changed';
    const order=await this.adapter.readOwned(orderId);
    if(!current())return 'session-changed';
    const hasPending=this.adapter.storage.getItem(key)!==null;
    if(!order||!validOrderId(order.orderId)||order.orderId.toLowerCase()!==normalizedOrderId||!order.payment||
       !Number.isFinite(order.total)||order.total<0||order.payment.amountDue!==order.total||
       (order.payment.status!==3&&order.payment.status!=='Paid')||
       (order.orderPaymentState!==2&&order.orderPaymentState!=='PaymentConfirmed')||
       (order.payment.method!==1&&order.payment.method!==2&&order.payment.method!=='OnlinePaymentAndCollect'&&order.payment.method!=='PayOnCollection')||
       typeof order.currency!=='string'||!order.currency.trim())return hasPending?'unresolved':'rejected';

    const binding={actorId:session.userId,sessionVersion:session.version,targetId:normalizedOrderId,action:'supplier-collection-confirmation',
     fingerprint:await operationFingerprint({amountDue:order.payment.amountDue,currency:order.currency.trim(),method:order.payment.method,status:order.payment.status}),expectedVersion:null};
    if(!current())return 'session-changed';
    const pending=readPending(this.adapter.storage,key,binding);
    if(pending.kind==='invalid'||pending.kind==='mismatch')return 'unresolved';

    const confirmsMockRecord=(value:unknown,marker:PendingOperation)=>
     receiptMatches<CollectionConfirmationResult>(value,marker)&&
     value.result.orderId.toLowerCase()===normalizedOrderId&&
     value.result.confirmation==='PendingSecureHandoverVerification';

    if(pending.kind==='match'){
     if(order.fulfillmentProgress!=='ReadyForCollection')return 'unresolved';
     const receipt=await this.adapter.receipt(pending.marker.operationId,pending.marker,
       {amountDue:order.payment.amountDue,currency:order.currency.trim(),method:order.payment.method,status:order.payment.status});
     if(!current())return 'session-changed';
     if(!confirmsMockRecord(receipt,pending.marker)||!clearPending(this.adapter.storage,key,pending.raw))return 'unresolved';
     return 'recorded';
    }

    if(order.fulfillmentProgress!=='ReadyForCollection')return 'rejected';
    const operationId=this.adapter.operationId();
    if(!validOperationId(operationId))return 'rejected';
    const marker:PendingOperation={...binding,operationId};
    const raw=writePending(this.adapter.storage,key,marker);
    if(!current())return 'session-changed';
    await this.adapter.confirm(orderId,marker,
      {amountDue:order.payment.amountDue,currency:order.currency.trim(),method:order.payment.method,status:order.payment.status});
    if(!current())return 'session-changed';
    const receipt=await this.adapter.receipt(operationId,marker,
      {amountDue:order.payment.amountDue,currency:order.currency.trim(),method:order.payment.method,status:order.payment.status});
    if(!current())return 'session-changed';
    if(!confirmsMockRecord(receipt,marker)||!clearPending(this.adapter.storage,key,raw))return 'unresolved';
    return 'recorded';
   });
  } catch {return current()?'unresolved':'session-changed';}
 }
}
