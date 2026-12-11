import type { BiddingReceiptApi } from '../../../../core/api/bidding-receipt-api';
import type { SaveSupplierBid, SupplierBid } from '../../../../core/api/supplier-bidding-api';
import type { CommittedOperationReceipt, PendingOperation } from '../../../../core/services/operation-recovery';
import { syntheticBiddingRecoveryState } from '../../../../core/services/synthetic-bidding-recovery-state';
import { OfferMutationCoordinator, type OfferMutationAdapter, type OfferSnapshot } from './offer-mutation-coordinator';

export type SubmitOfferIntent = { kind:'submit'; requestId:string; input:SaveSupplierBid };
export type SyntheticSubmitReceipt = CommittedOperationReceipt<SupplierBid>;
export type SubmitOutcome = 'committed'|'rejected'|'unresolved'|'busy'|'session-changed';
export type SubmitPreparationState = { status:'idle'|'loading'|SubmitOutcome; message:string };

/** Synthetic evidence includes current Supplier, opportunity, catalogue and pricing eligibility. */
export type SyntheticSubmitSnapshot = OfferSnapshot & {
  supplierUserId:string; sessionVersion:number; canSubmit:boolean; serverTimeUtc:string;
};
export interface SyntheticSupplierSubmitPorts {
  session:OfferMutationAdapter['session'];
  readOwned(intent:SubmitOfferIntent):Promise<SyntheticSubmitSnapshot>;
  submitMock(intent:SubmitOfferIntent,marker:PendingOperation):Promise<SyntheticSubmitReceipt>;
  receipt:Pick<BiddingReceiptApi,'lookupOffer'>;
  locks:OfferMutationAdapter['locks'];
  storage:OfferMutationAdapter['storage'];
  operationId:OfferMutationAdapter['operationId'];
}

export const instant=(value:unknown):number=>typeof value==='string'&&/(?:Z|[+-]\d\d:\d\d)$/.test(value)?Date.parse(value):NaN;
export const nullableText=(value:unknown):boolean=>value===null||typeof value==='string'&&value.length<=2000;
export const price=(value:unknown):boolean=>typeof value==='number'&&Number.isFinite(value)&&value>0&&
  /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(String(value))&&Number.isSafeInteger(Math.round(value*100));

/** Synthetic preparation only; it never calls the production offer transport. */
export class SyntheticSupplierSubmitPreparation {
  private readonly coordinator:OfferMutationCoordinator;
  private currentState:SubmitPreparationState={status:'idle',message:''};

  constructor(ports:SyntheticSupplierSubmitPorts) {
    this.coordinator=new OfferMutationCoordinator({
      session:()=>ports.session(),
      readOwned:intent=>{
        if(intent.kind!=='submit')throw new Error('Only synthetic submission is supported');
        return ports.readOwned(intent);
      },
      canPrepare:(snapshot,intent)=>{
        if(intent.kind!=='submit')return false;
        const evidence=snapshot as Partial<SyntheticSubmitSnapshot>,session=ports.session();
        const start=instant(snapshot.opportunity.request.startAtUtc),end=instant(snapshot.opportunity.request.endAtUtc),now=instant(evidence.serverTimeUtc);
        return !!session?.approved&&evidence.supplierUserId===session.userId&&evidence.sessionVersion===session.version&&evidence.canSubmit===true&&
          Number.isFinite(start)&&Number.isFinite(end)&&Number.isFinite(now)&&start<=now&&now<end&&
          intent.input.rowVersion===undefined&&intent.input.revisionReason===null&&
          Object.keys(intent.input).every(key=>['items','rowVersion','terms','revisionReason'].includes(key))&&nullableText(intent.input.terms)&&
          intent.input.items.every(item=>Object.keys(item).every(key=>['biddingRequestItemId','productId','quantity','unitPrice','warrantyMonths','deliveryDays','specifications','terms'].includes(key))&&
            item.productId<=2147483647&&item.quantity<=2147483647&&price(item.unitPrice)&&nullableText(item.specifications)&&nullableText(item.terms)&&
            snapshot.opportunity.items.some(required=>required.id===item.biddingRequestItemId&&required.quantity===item.quantity));
      },
      dispatch:(intent,marker)=>{
        if(intent.kind!=='submit'||marker.action!=='submit'||marker.targetId!==intent.requestId||marker.expectedVersion!==null)
          throw new Error('Invalid synthetic offer submission');
        return ports.submitMock(intent,marker);
      },
      receipt:(operationId,marker,intent)=>{
        if(intent.kind!=='submit'||marker.action!=='submit'||marker.operationId!==operationId)return Promise.resolve(null);
        return ports.receipt.lookupOffer(marker,intent);
      },
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<SubmitPreparationState> { return this.currentState; }
  get recoveryState() { return syntheticBiddingRecoveryState(this.currentState); }

  async submit(requestId:string,input:SaveSupplierBid):Promise<SubmitOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      if(!input||!Array.isArray(input.items)||input.items.some(item=>!item||typeof item!=='object')) {
        this.currentState={status:'rejected',message:'The synthetic offer input could not be verified.'};return 'rejected';
      }
      // Capture the intent before asynchronous work so caller edits cannot change its binding.
      const items=input.items.map(item=>Object.freeze({...item}));Object.freeze(items);
      const captured:SaveSupplierBid={...input,items};Object.freeze(captured);
      const outcome=await this.coordinator.execute({kind:'submit',requestId,input:captured});
      const messages:Record<SubmitOutcome,string>={
        committed:'The synthetic offer receipt was confirmed.',
        rejected:'The synthetic opportunity, offer or Supplier session could not be verified.',
        unresolved:'The offer outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another offer recovery is in progress.',
        'session-changed':'The session changed before the offer outcome could be verified.'
      };
      this.currentState={status:outcome,message:messages[outcome]};return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The offer outcome could not be verified. Keep the pending operation.'};return 'unresolved';
    }
  }
}
