import { PickupTransition } from '../../../../core/api/pickup-api';
import { SupplierOrderDetails } from '../../../../core/api/supplier-orders-api';
import { validOrderId } from '../../../../core/api/buyer-orders-api';

// Internal adapter only; the production collection gate remains disabled.
export interface CollectionConfirmationAdapter {
 session():{userId:string;version:number;supplier:boolean}|null;
 readOwned(orderId:string):Promise<SupplierOrderDetails|null>;
 confirm(orderId:string):Promise<PickupTransition>;
 locks:Pick<LockManager,'request'>;
 storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
 operationId():string;
}
export class CollectionConfirmationCoordinator {
 constructor(private readonly adapter:CollectionConfirmationAdapter){}
 async execute(orderId:string):Promise<'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed'> {
  const session=this.adapter.session();if(!session?.supplier||!session.userId||!validOrderId(orderId))return 'rejected';
  const current=()=>{const now=this.adapter.session();return !!now&&now.supplier&&now.userId===session.userId&&now.version===session.version;};
  const key=`bidlify-collection-pending:${session.userId}:${orderId.toLowerCase()}`;
  try{return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock)return 'busy';if(!current())return 'session-changed';if(this.adapter.storage.getItem(key)!==null)return 'unresolved';
   const order=await this.adapter.readOwned(orderId);if(!current())return 'session-changed';
   if(!order||order.orderId.toLowerCase()!==orderId.toLowerCase()||order.fulfillmentProgress!=='ReadyForCollection'||!order.payment||
      (order.payment.status!==3&&order.payment.status!=='Paid')||!Number.isFinite(order.total)||order.total<0||order.payment.amountDue!==order.total)return 'rejected';
   const marker=this.adapter.operationId();if(!validOrderId(marker))return 'rejected';this.adapter.storage.setItem(key,marker);
   if(!current())return 'session-changed';const response=await this.adapter.confirm(orderId);if(!current())return 'session-changed';
   if(!response||response.orderId.toLowerCase()!==orderId.toLowerCase()||response.pickupStatus!=='Collected'||!response.collectedAtUtc||this.adapter.storage.getItem(key)!==marker)return 'unresolved';
   this.adapter.storage.removeItem(key);return 'confirmed';
  });}catch{return current()?'unresolved':'session-changed';}
 }
}
