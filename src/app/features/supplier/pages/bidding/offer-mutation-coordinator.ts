import { SaveSupplierBid, SupplierBid, SupplierOpportunityDetail, WithdrawSupplierBid } from '../../../../core/api/supplier-bidding-api';
import { clearPending, CommittedOperationReceipt, operationFingerprint, PendingOperation, readPending, receiptMatches, validOperationId, writePending } from '../../../../core/services/operation-recovery';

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
  canPrepare?(snapshot:OfferSnapshot,intent:OfferIntent):boolean;
  // Synthetic adapter contract: return only after the offer mutation and receipt commit atomically.
  dispatch(intent:OfferIntent,operation:PendingOperation):Promise<CommittedOperationReceipt<SupplierBid>>;
  receipt(operationId:string,marker:PendingOperation,intent:OfferIntent):Promise<CommittedOperationReceipt<SupplierBid>|null>;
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
    const expectedVersion=intent.kind==='submit'?null:(intent.input.rowVersion??null);
    try {
      const binding={actorId:session.userId,sessionVersion:session.version,targetId:intent.requestId,action:intent.kind,
        fingerprint:await operationFingerprint(intent)};
      const committed=(receipt:unknown,marker:PendingOperation):boolean=>receiptMatches<SupplierBid>(receipt,marker)&&
        !!receipt.result&&id(receipt.result.id)&&receipt.result.biddingRequestId===intent.requestId&&
        (intent.kind==='submit'||receipt.result.id===intent.bidId)&&rowVersion(receipt.result.rowVersion)&&
        (intent.kind==='withdraw'?receipt.result.status==='Withdrawn':receipt.result.status==='Active');
      return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock)return 'busy';
      if(!current())return 'session-changed';
      const pending=readPending(this.adapter.storage,key,{...binding,expectedVersion});
      if(pending.kind==='invalid'||pending.kind==='mismatch')return 'unresolved';
      if(pending.kind==='match'){
        const receipt=await this.adapter.receipt(pending.marker.operationId,pending.marker,intent);if(!current())return 'session-changed';
        if(!committed(receipt,pending.marker)||!clearPending(this.adapter.storage,key,pending.raw))return 'unresolved';
        return 'committed';
      }
      const snapshot=await this.adapter.readOwned(intent);
      if(!current())return 'session-changed';
      if(!snapshot?.opportunity||snapshot.opportunity.request?.id!==intent.requestId||!Array.isArray(snapshot.opportunity.items))return 'rejected';
      if(this.adapter.canPrepare?.(snapshot,intent)===false)return 'rejected';
      const bid=snapshot.bid;
      if(intent.kind==='submit') {
        if(bid||snapshot.opportunity.ownBid||!validItems(intent.input,snapshot)||intent.input.rowVersion)return 'rejected';
      } else {
        if(!bid||bid.id!==intent.bidId||bid.biddingRequestId!==intent.requestId||bid.requestStatus!=='Open'||bid.status!=='Active'||!rowVersion(bid.rowVersion)||bid.rowVersion!==intent.input.rowVersion)return 'rejected';
        if(intent.kind==='revise'&&!validItems(intent.input,snapshot))return 'rejected';
        if(intent.kind==='withdraw'&&(!intent.input.reason||!intent.input.reason.trim()))return 'rejected';
      }
      const operationId=this.adapter.operationId();if(!validOperationId(operationId))return 'rejected';
      const marker:PendingOperation={...binding,expectedVersion,operationId};
      const raw=writePending(this.adapter.storage,key,marker);
      if(!current())return 'session-changed';
      const receipt=await this.adapter.dispatch(intent,marker);
      if(!current())return 'session-changed';
      if(!committed(receipt,marker)||!clearPending(this.adapter.storage,key,raw))return 'unresolved';
      return 'committed';
      });
    } catch { return current()?'unresolved':'session-changed'; }
  }
}
