import { validOrderId } from '../../../../core/api/buyer-orders-api';
import { SupplierOrderDetails } from '../../../../core/api/supplier-orders-api';

// Mock-adapter boundary only. Supplier acknowledgement is not independent bank verification.
export interface PaymentAcknowledgementAdapter {
 session():{userId:string;version:number;supplier:boolean}|null;
 readOwned(orderId:string):Promise<SupplierOrderDetails|null>;
 acknowledge(orderId:string,input:{fundsReceived:true;receivedAmount:number}):Promise<{orderId:string;status:number|string;amountDue:number;currency:string}>;
 locks:Pick<LockManager,'request'>;storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;operationId():string;
}
export class PaymentAcknowledgementCoordinator {
 constructor(private readonly adapter:PaymentAcknowledgementAdapter){}
 async execute(orderId:string,amount:number):Promise<'acknowledged'|'rejected'|'unresolved'|'busy'|'session-changed'> {
  const session=this.adapter.session();if(!session?.supplier||!session.userId||!validOrderId(orderId)||!Number.isFinite(amount)||amount<0)return 'rejected';
  const current=()=>{const now=this.adapter.session();return !!now&&now.supplier&&now.userId===session.userId&&now.version===session.version;};
  const key=`bidlify-payment-ack-pending:${session.userId}:${orderId.toLowerCase()}`;
  try{return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock)return 'busy';if(!current())return 'session-changed';if(this.adapter.storage.getItem(key)!==null)return 'unresolved';
   const order=await this.adapter.readOwned(orderId);if(!current())return 'session-changed';
   if(!order||order.orderId.toLowerCase()!==orderId.toLowerCase()||!order.payment||!Number.isFinite(order.total)||order.total<0||order.payment.amountDue!==order.total||amount!==order.total||
      (order.orderPaymentState!==1&&order.orderPaymentState!=='AwaitingPayment')||
      !(((order.payment.method===1||order.payment.method==='OnlinePaymentAndCollect')&&(order.payment.status===2||order.payment.status==='PendingSupplierVerification'))||
        ((order.payment.method===2||order.payment.method==='PayOnCollection')&&(order.payment.status===1||order.payment.status==='Unpaid'))))return 'rejected';
   const marker=this.adapter.operationId();if(!validOrderId(marker))return 'rejected';this.adapter.storage.setItem(key,marker);if(!current())return 'session-changed';
   const result=await this.adapter.acknowledge(orderId,{fundsReceived:true,receivedAmount:amount});if(!current())return 'session-changed';
   if(!result||result.orderId.toLowerCase()!==orderId.toLowerCase()||(result.status!==3&&result.status!=='Paid')||result.amountDue!==amount||result.currency!==order.currency||this.adapter.storage.getItem(key)!==marker)return 'unresolved';
   this.adapter.storage.removeItem(key);return 'acknowledged';
  });}catch{return current()?'unresolved':'session-changed';}
 }
}
