import { validOrderId } from '../../../../core/api/order-id';
import type { SupplierOrderDetails } from '../../../../core/api/supplier-orders-api';
import { clearPending, CommittedOperationReceipt, operationFingerprint, PendingOperation, readPending, receiptMatches, validOperationId, writePending } from '../../../../core/services/operation-recovery';
import { PAYMENT_SUBMISSION_LOCK } from '../../../../core/services/payment-submission-lock';

export interface PaymentAcknowledgementResult {
 orderId:string;
 acknowledgement:'AcknowledgementRecorded';
 receivedAmount:number;
 currency:string;
}
export interface PaymentAcknowledgementReceiptIntent { amount:number; currency:string; }
export interface SupplierPaymentAcknowledgementRequest { fundsReceived:true; receivedAmount:number; }

// Mock-adapter boundary only. This records a Supplier acknowledgement for review; it never verifies funds.
export interface PaymentAcknowledgementAdapter {
 session():{userId:string;version:number;supplier:boolean}|null;
 readOwned(orderId:string):Promise<SupplierOrderDetails|null>;
 acknowledge(orderId:string,input:SupplierPaymentAcknowledgementRequest,operation:PendingOperation,intent:PaymentAcknowledgementReceiptIntent):Promise<void>;
 receipt(operationId:string,marker:PendingOperation,intent:PaymentAcknowledgementReceiptIntent):Promise<CommittedOperationReceipt<PaymentAcknowledgementResult>|null>;
 locks:Pick<LockManager,'request'>;
 storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
 operationId():string;
}

export class PaymentAcknowledgementCoordinator {
 constructor(private readonly adapter:PaymentAcknowledgementAdapter){}

 async execute(orderId:string,amount:number):Promise<'acknowledged'|'rejected'|'unresolved'|'busy'|'session-changed'> {
  const session=this.adapter.session();
  if(!session?.supplier||!session.userId||!validOrderId(orderId)||!Number.isFinite(amount)||amount<0)return 'rejected';
  const current=()=>{const now=this.adapter.session();return !!now&&now.supplier&&now.userId===session.userId&&now.version===session.version;};
  const key=`bidlify-payment-ack:${session.userId}:${orderId.toLowerCase()}`;

  try {
   return await this.adapter.locks.request(PAYMENT_SUBMISSION_LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
    if(!lock)return 'busy';
    if(!current())return 'session-changed';
    const order=await this.adapter.readOwned(orderId);
    if(!current())return 'session-changed';
    const hasPending=this.adapter.storage.getItem(key)!==null;
    if(!order||!order.orderId||order.orderId.toLowerCase()!==orderId.toLowerCase()||!order.payment||
       !Number.isFinite(order.total)||order.total<0||order.payment.amountDue!==order.total||
       typeof order.currency!=='string'||!order.currency.trim())return hasPending?'unresolved':'rejected';

    const binding={actorId:session.userId,sessionVersion:session.version,targetId:orderId.toLowerCase(),action:'supplier-payment-acknowledgement',
     fingerprint:await operationFingerprint({amount,currency:order.currency.trim()}),expectedVersion:null};
    if(!current())return 'session-changed';
    const pending=readPending(this.adapter.storage,key,binding);
    if(pending.kind==='invalid'||pending.kind==='mismatch')return 'unresolved';

    const confirmsAcknowledgement=(value:unknown,marker:PendingOperation)=>
     receiptMatches<PaymentAcknowledgementResult>(value,marker)&&
     value.result.orderId.toLowerCase()===orderId.toLowerCase()&&
     value.result.acknowledgement==='AcknowledgementRecorded'&&
     value.result.receivedAmount===amount&&value.result.currency===order.currency;

    if(pending.kind==='match'){
     // A receipt for the old intent cannot reconcile a different current amount due.
     if(amount!==order.total)return 'unresolved';
     const receipt=await this.adapter.receipt(pending.marker.operationId,pending.marker,{amount,currency:order.currency.trim()});
     if(!current())return 'session-changed';
     if(!confirmsAcknowledgement(receipt,pending.marker)||!clearPending(this.adapter.storage,key,pending.raw))return 'unresolved';
     return 'acknowledged';
    }

    if(amount!==order.total)return 'rejected';

    const eligibleOnline=(order.payment.method===1||order.payment.method==='OnlinePaymentAndCollect')&&
     (order.payment.status===2||order.payment.status==='PendingSupplierVerification');
    const eligibleCollection=(order.payment.method===2||order.payment.method==='PayOnCollection')&&
     (order.payment.status===1||order.payment.status==='Unpaid');
    if((order.orderPaymentState!==1&&order.orderPaymentState!=='AwaitingPayment')||(!eligibleOnline&&!eligibleCollection))return 'rejected';

    const operationId=this.adapter.operationId();
    if(!validOperationId(operationId))return 'rejected';
    const marker:PendingOperation={...binding,operationId};
    const raw=writePending(this.adapter.storage,key,marker);
    if(!current())return 'session-changed';
    await this.adapter.acknowledge(orderId,{fundsReceived:true,receivedAmount:amount},marker,{amount,currency:order.currency.trim()});
    if(!current())return 'session-changed';
    const receipt=await this.adapter.receipt(operationId,marker,{amount,currency:order.currency.trim()});
    if(!current())return 'session-changed';
    if(!confirmsAcknowledgement(receipt,marker)||!clearPending(this.adapter.storage,key,raw))return 'unresolved';
    return 'acknowledged';
   });
  } catch {return current()?'unresolved':'session-changed';}
 }
}
