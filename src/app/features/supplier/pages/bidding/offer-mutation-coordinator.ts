import { SaveSupplierBid, SupplierBid, SupplierOpportunityDetail, WithdrawSupplierBid } from '../../../../core/api/supplier-bidding-api';

// Internal contract only: no production component constructs this coordinator.
// The adapter must obtain the opportunity or offer through an authorized current-session read.
export type OfferIntent =
  | { kind:'submit'; requestId:string; input:SaveSupplierBid }
  | { kind:'revise'; requestId:string; bidId:string; input:SaveSupplierBid }
  | { kind:'withdraw'; requestId:string; bidId:string; input:WithdrawSupplierBid };
export type OfferSnapshot = { opportunity:SupplierOpportunityDetail; bid:SupplierBid|null };
export interface OfferMutationAdapter {
  session(): { userId:string; version:number; approved:boolean } | null;
  readOwned(intent:OfferIntent):Promise<OfferSnapshot>;
  dispatch(intent:OfferIntent):Promise<SupplierBid>;
  storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
  locks:Pick<LockManager,'request'>;
  operationId():string;
}
export type OfferMutationResult = 'committed'|'rejected'|'unresolved'|'busy'|'session-changed';

const id = (v:unknown):v is string => typeof v==='string' && /^[1-9][0-9]{0,18}$/.test(v) && BigInt(v)<=9223372036854775807n;
const rowVersion = (v:unknown):v is string => typeof v==='string' && /^[A-Za-z0-9+/]{11}=$/.test(v);
function validItems(input:SaveSupplierBid, snapshot:OfferSnapshot):boolean {
  return Array.isArray(input.items) && input.items.length>0 && input.items.length<=25 &&
    new Set(input.items.map(i=>i.biddingRequestItemId)).size===input.items.length &&
    input.items.every(i=>id(i.biddingRequestItemId)&&Number.isSafeInteger(i.productId)&&i.productId>0&&
      Number.isSafeInteger(i.quantity)&&i.quantity>0&&Number.isFinite(i.unitPrice)&&i.unitPrice>0&&
      Number.isInteger(i.warrantyMonths)&&i.warrantyMonths>=0&&i.warrantyMonths<=120&&
      Number.isSafeInteger(i.deliveryDays)&&i.deliveryDays>0&&i.deliveryDays<=365&&snapshot.opportunity.items.some(r=>r.id===i.biddingRequestItemId&&r.canQuote));
}

export class OfferMutationCoordinator {
  constructor(private readonly adapter:OfferMutationAdapter) {}
  async execute(intent:OfferIntent):Promise<OfferMutationResult> {
    const session=this.adapter.session();
    if(!session?.approved||!session.userId||!id(intent.requestId)||(intent.kind!=='submit'&&!id(intent.bidId)))return 'rejected';
    const current=()=>{const now=this.adapter.session();return !!now&&now.approved&&now.userId===session.userId&&now.version===session.version;};
    const key=`bidlify-offer-pending:${session.userId}:${intent.requestId}`;
    try { return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock)return 'busy';
      if(!current())return 'session-changed';
      if(this.adapter.storage.getItem(key)!==null)return 'unresolved';
      const snapshot=await this.adapter.readOwned(intent);
      if(!current())return 'session-changed';
      if(!snapshot?.opportunity||snapshot.opportunity.request?.id!==intent.requestId||!Array.isArray(snapshot.opportunity.items))return 'rejected';
      const bid=snapshot.bid;
      if(intent.kind==='submit') {
        if(bid||snapshot.opportunity.ownBid||!validItems(intent.input,snapshot)||intent.input.rowVersion)return 'rejected';
      } else {
        if(!bid||bid.id!==intent.bidId||bid.biddingRequestId!==intent.requestId||bid.requestStatus!=='Open'||bid.status!=='Active'||!rowVersion(bid.rowVersion)||bid.rowVersion!==intent.input.rowVersion)return 'rejected';
        if(intent.kind==='revise'&&!validItems(intent.input,snapshot))return 'rejected';
        if(intent.kind==='withdraw'&&(!intent.input.reason||!intent.input.reason.trim()))return 'rejected';
      }
      const marker=this.adapter.operationId();if(!/^[0-9a-f-]{36}$/i.test(marker))return 'rejected';
      this.adapter.storage.setItem(key,marker);
      if(!current())return 'session-changed';
      const result=await this.adapter.dispatch(intent);
      if(!current())return 'session-changed';
      if(!result||!id(result.id)||result.biddingRequestId!==intent.requestId||(intent.kind!=='submit'&&result.id!==intent.bidId)||!rowVersion(result.rowVersion)||
        (intent.kind==='withdraw'?result.status!=='Withdrawn':result.status!=='Active'))return 'unresolved';
      if(this.adapter.storage.getItem(key)!==marker)return 'unresolved';
      this.adapter.storage.removeItem(key);
      return 'committed';
    }); } catch { return current()?'unresolved':'session-changed'; }
  }
}
