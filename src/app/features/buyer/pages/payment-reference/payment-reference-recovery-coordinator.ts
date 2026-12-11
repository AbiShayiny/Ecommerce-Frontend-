import { clearPending, CommittedOperationReceipt, operationFingerprint, PendingOperation, readPending, receiptMatches, validOperationId, writePending } from '../../../../core/services/operation-recovery';
import { PAYMENT_SUBMISSION_LOCK } from '../../../../core/services/payment-submission-lock';
import { validOrderId } from '../../../../core/api/order-id';

export interface PaymentReferenceResult { orderId:string; status:number|string; amountDue:number; currency:string; }
export interface PaymentReferenceReceiptIntent { reference:string; amountDue:number; currency:string; }
export interface PaymentReferenceAdapter {
  session():{userId:string;version:number;buyer:boolean}|null;
  readOwned(orderId:string):Promise<{orderId:string;orderPaymentState:number|string;currency:string;payment:{method:number|string;status:number|string;amountDue:number}|null;total:number}|null>;
  submit(orderId:string,reference:string,operation:PendingOperation,intent:PaymentReferenceReceiptIntent):Promise<void>;
  receipt(operationId:string,marker:PendingOperation,intent:PaymentReferenceReceiptIntent):Promise<CommittedOperationReceipt<PaymentReferenceResult>|null>;
  locks:Pick<LockManager,'request'>;
  storage:Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'>;
  operationId():string;
}

// Synthetic adapter only. A committed receipt says the reference was accepted for review; it never verifies funds.
export class PaymentReferenceRecoveryCoordinator {
  constructor(private readonly adapter:PaymentReferenceAdapter){}
  async execute(orderId:string,reference:string):Promise<'submitted'|'rejected'|'unresolved'|'busy'|'session-changed'> {
    const session=this.adapter.session();
    if(!session?.buyer||!session.userId||!validOrderId(orderId)||!reference.trim())return 'rejected';
    const current=()=>{const value=this.adapter.session();return !!value&&value.buyer&&value.userId===session.userId&&value.version===session.version;};
    const key=`bidlify-payment-reference:${session.userId}:${orderId}`;
    try {
      return await this.adapter.locks.request(PAYMENT_SUBMISSION_LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
        if(!lock)return 'busy';if(!current())return 'session-changed';
        // Older markers used the caller's GUID casing. Never bypass an alias or ambiguous marker.
        for(let i=0;i<this.adapter.storage.length;i++){
          const candidate=this.adapter.storage.key(i);
          if(candidate&&candidate!==key&&candidate.toLowerCase()===key.toLowerCase())return 'unresolved';
        }
        const hasPending=this.adapter.storage.getItem(key)!==null;
        const order=await this.adapter.readOwned(orderId);if(!current())return 'session-changed';
        if(!order||!validOrderId(order.orderId)||order.orderId!==orderId||!order.payment||!Number.isFinite(order.total)||order.total<0||order.total!==order.payment.amountDue||
          typeof order.currency!=='string'||!/^[A-Z]{3}$/.test(order.currency))return hasPending?'unresolved':'rejected';
        const intent:PaymentReferenceReceiptIntent={reference:reference.trim(),amountDue:order.payment.amountDue,currency:order.currency};
        const binding={actorId:session.userId,sessionVersion:session.version,targetId:orderId,action:'payment-reference',fingerprint:await operationFingerprint(intent)};
        const confirmed=(receipt:unknown,marker:PendingOperation)=>receiptMatches<PaymentReferenceResult>(receipt,marker)&&
          receipt.result?.orderId===orderId&&receipt.result.amountDue===order.payment!.amountDue&&receipt.result.currency===order.currency&&
          (receipt.result.status===2||receipt.result.status==='PendingSupplierVerification');
        if(!current())return 'session-changed';
        const pending=readPending(this.adapter.storage,key,binding);
        if(pending.kind==='invalid'||pending.kind==='mismatch')return 'unresolved';
        if(pending.kind==='match'){
          const receipt=await this.adapter.receipt(pending.marker.operationId,pending.marker,intent);if(!current())return 'session-changed';
          if(!confirmed(receipt,pending.marker)||!clearPending(this.adapter.storage,key,pending.raw))return 'unresolved';
          return 'submitted';
        }
        if((order.orderPaymentState!==1&&order.orderPaymentState!=='AwaitingPayment')||
          !((order.payment.method===1||order.payment.method==='OnlinePaymentAndCollect')&&
            [1,2,'Unpaid','PendingSupplierVerification'].includes(order.payment.status)))return 'rejected';
        const operationId=this.adapter.operationId();if(!validOperationId(operationId))return 'rejected';
        const marker:PendingOperation={...binding,expectedVersion:null,operationId};
        const raw=writePending(this.adapter.storage,key,marker);if(!current())return 'session-changed';
        await this.adapter.submit(orderId,reference.trim(),marker,intent);if(!current())return 'session-changed';
        const receipt=await this.adapter.receipt(operationId,marker,intent);if(!current())return 'session-changed';
        if(!confirmed(receipt,marker)||!clearPending(this.adapter.storage,key,raw))return 'unresolved';
        return 'submitted';
      });
    } catch {return current()?'unresolved':'session-changed';}
  }
}
