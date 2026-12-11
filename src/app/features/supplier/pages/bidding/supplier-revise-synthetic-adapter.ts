import { safeVersion, type BiddingReceiptApi } from '../../../../core/api/bidding-receipt-api';
import type { ReviseSupplierOfferInput, SupplierBid } from '../../../../core/api/supplier-bidding-api';
import type { CommittedOperationReceipt, PendingOperation } from '../../../../core/services/operation-recovery';
import { syntheticBiddingRecoveryState } from '../../../../core/services/synthetic-bidding-recovery-state';
import { OfferMutationCoordinator, type OfferMutationAdapter, type OfferSnapshot } from './offer-mutation-coordinator';
import { instant, nullableText, price } from './supplier-submit-synthetic-adapter';

export type ReviseOfferIntent = { kind:'revise'; requestId:string; bidId:string; input:ReviseSupplierOfferInput };
export type SyntheticRevisionReceipt = CommittedOperationReceipt<SupplierBid>;
export type ReviseOutcome = 'committed'|'rejected'|'unresolved'|'busy'|'session-changed';
export type RevisePreparationState = { status:'idle'|'loading'|ReviseOutcome; message:string };

/** Synthetic evidence includes current ownership, catalogue, pricing and revision eligibility. */
export type SyntheticReviseSnapshot = OfferSnapshot & {
  supplierUserId:string; sessionVersion:number; canRevise:boolean; serverTimeUtc:string;
};
export interface SyntheticSupplierRevisePorts {
  session:OfferMutationAdapter['session'];
  readOwned(intent:ReviseOfferIntent):Promise<SyntheticReviseSnapshot>;
  reviseMock(intent:ReviseOfferIntent,marker:PendingOperation):Promise<SyntheticRevisionReceipt>;
  receipt:Pick<BiddingReceiptApi,'lookupOffer'>;
  locks:OfferMutationAdapter['locks'];
  storage:OfferMutationAdapter['storage'];
  operationId:OfferMutationAdapter['operationId'];
}

/** Synthetic preparation only; it never calls the production revision transport. */
export class SyntheticSupplierRevisePreparation {
  private readonly coordinator:OfferMutationCoordinator;
  private currentState:RevisePreparationState={status:'idle',message:''};

  constructor(ports:SyntheticSupplierRevisePorts) {
    this.coordinator=new OfferMutationCoordinator({
      session:()=>ports.session(),
      readOwned:intent=>{
        if(intent.kind!=='revise'||typeof intent.input.rowVersion!=='string')throw new Error('Only synthetic revision is supported');
        return ports.readOwned(intent as ReviseOfferIntent);
      },
      canPrepare:(snapshot,intent)=>{
        if(intent.kind!=='revise')return false;
        const evidence=snapshot as Partial<SyntheticReviseSnapshot>,session=ports.session(),bid=snapshot.bid;
        const start=instant(snapshot.opportunity.request.startAtUtc),end=instant(snapshot.opportunity.request.endAtUtc),now=instant(evidence.serverTimeUtc);
        return !!session?.approved&&evidence.supplierUserId===session.userId&&evidence.sessionVersion===session.version&&evidence.canRevise===true&&
          Number.isFinite(start)&&Number.isFinite(end)&&Number.isFinite(now)&&start<=now&&now<end&&
          !!bid&&Number.isSafeInteger(bid.revisionNumber)&&bid.revisionNumber>=1&&bid.revisionNumber<2147483647&&
          safeVersion(intent.input.rowVersion as string)&&
          (intent.input.revisionReason===null||typeof intent.input.revisionReason==='string'&&intent.input.revisionReason.length<=500)&&
          Object.keys(intent.input).every(key=>['items','rowVersion','terms','revisionReason'].includes(key))&&nullableText(intent.input.terms)&&
          intent.input.items.every(item=>Object.keys(item).every(key=>['biddingRequestItemId','productId','quantity','unitPrice','warrantyMonths','deliveryDays','specifications','terms'].includes(key))&&
            item.productId<=2147483647&&item.quantity<=2147483647&&price(item.unitPrice)&&nullableText(item.specifications)&&nullableText(item.terms)&&
            snapshot.opportunity.items.some(required=>required.id===item.biddingRequestItemId&&required.quantity===item.quantity));
      },
      dispatch:(intent,marker)=>{
        if(intent.kind!=='revise'||typeof intent.input.rowVersion!=='string'||marker.action!=='revise'||
          marker.targetId!==intent.requestId||marker.expectedVersion!==intent.input.rowVersion)
          throw new Error('Invalid synthetic offer revision');
        return ports.reviseMock(intent as ReviseOfferIntent,marker);
      },
      receipt:(operationId,marker,intent)=>{
        if(intent.kind!=='revise'||marker.action!=='revise'||marker.operationId!==operationId)return Promise.resolve(null);
        return ports.receipt.lookupOffer(marker,intent);
      },
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<RevisePreparationState> { return this.currentState; }
  get recoveryState() { return syntheticBiddingRecoveryState(this.currentState); }

  async revise(requestId:string,bidId:string,input:ReviseSupplierOfferInput):Promise<ReviseOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      if(!input||!Array.isArray(input.items)||input.items.some(item=>!item||typeof item!=='object')) {
        this.currentState={status:'rejected',message:'The synthetic revision input could not be verified.'};return 'rejected';
      }
      const items=input.items.map(item=>Object.freeze({...item}));Object.freeze(items);
      const captured:ReviseSupplierOfferInput={...input,items};Object.freeze(captured);
      const outcome=await this.coordinator.execute({kind:'revise',requestId,bidId,input:captured});
      const messages:Record<ReviseOutcome,string>={
        committed:'The synthetic revision receipt was confirmed.',
        rejected:'The synthetic offer, revision eligibility or Supplier session could not be verified.',
        unresolved:'The revision outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another offer recovery is in progress.',
        'session-changed':'The session changed before the revision outcome could be verified.'
      };
      this.currentState={status:outcome,message:messages[outcome]};return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The revision outcome could not be verified. Keep the pending operation.'};return 'unresolved';
    }
  }
}
