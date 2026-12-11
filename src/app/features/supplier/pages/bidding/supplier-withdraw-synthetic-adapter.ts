import { safeText, safeVersion, trimDotNet, type BiddingReceiptApi } from '../../../../core/api/bidding-receipt-api';
import type { SupplierBid, WithdrawSupplierBid } from '../../../../core/api/supplier-bidding-api';
import type { CommittedOperationReceipt, PendingOperation } from '../../../../core/services/operation-recovery';
import { syntheticBiddingRecoveryState } from '../../../../core/services/synthetic-bidding-recovery-state';
import { OfferMutationCoordinator, type OfferMutationAdapter, type OfferSnapshot } from './offer-mutation-coordinator';
import { instant } from './supplier-submit-synthetic-adapter';

export type WithdrawOfferIntent = { kind:'withdraw'; requestId:string; bidId:string; input:WithdrawSupplierBid };
export type SyntheticWithdrawalReceipt = CommittedOperationReceipt<SupplierBid>;
export type WithdrawOutcome = 'committed'|'rejected'|'unresolved'|'busy'|'session-changed';
export type WithdrawPreparationState = { status:'idle'|'loading'|WithdrawOutcome; message:string };

/** Synthetic evidence includes the current Supplier and withdrawal eligibility. */
export type SyntheticWithdrawSnapshot = OfferSnapshot & {
  supplierUserId:string; sessionVersion:number; canWithdraw:boolean; serverTimeUtc:string;
};
export interface SyntheticSupplierWithdrawPorts {
  session:OfferMutationAdapter['session'];
  readOwned(intent:WithdrawOfferIntent):Promise<SyntheticWithdrawSnapshot>;
  withdrawMock(intent:WithdrawOfferIntent,marker:PendingOperation):Promise<SyntheticWithdrawalReceipt>;
  receipt:Pick<BiddingReceiptApi,'lookupOffer'>;
  locks:OfferMutationAdapter['locks'];
  storage:OfferMutationAdapter['storage'];
  operationId:OfferMutationAdapter['operationId'];
}

/** Synthetic preparation only; it never calls the production withdrawal transport. */
export class SyntheticSupplierWithdrawPreparation {
  private readonly coordinator:OfferMutationCoordinator;
  private currentState:WithdrawPreparationState={status:'idle',message:''};

  constructor(ports:SyntheticSupplierWithdrawPorts) {
    this.coordinator=new OfferMutationCoordinator({
      session:()=>ports.session(),
      readOwned:intent=>{
        if(intent.kind!=='withdraw')throw new Error('Only synthetic withdrawal is supported');
        return ports.readOwned(intent);
      },
      canPrepare:(snapshot,intent)=>{
        if(intent.kind!=='withdraw')return false;
        const evidence=snapshot as Partial<SyntheticWithdrawSnapshot>,session=ports.session();
        const start=instant(snapshot.opportunity.request.startAtUtc),end=instant(snapshot.opportunity.request.endAtUtc),now=instant(evidence.serverTimeUtc);
        return !!session?.approved&&evidence.supplierUserId===session.userId&&evidence.sessionVersion===session.version&&evidence.canWithdraw===true&&
          Number.isFinite(start)&&Number.isFinite(end)&&Number.isFinite(now)&&start<=now&&now<end&&
          safeVersion(intent.input.rowVersion)&&typeof intent.input.reason==='string'&&safeText(intent.input.reason)&&
          intent.input.reason.length<=500&&trimDotNet(intent.input.reason).length>0&&
          Object.keys(intent.input).every(key=>key==='rowVersion'||key==='reason');
      },
      dispatch:(intent,marker)=>{
        if(intent.kind!=='withdraw'||marker.action!=='withdraw'||marker.targetId!==intent.requestId||marker.expectedVersion!==intent.input.rowVersion)
          throw new Error('Invalid synthetic offer withdrawal');
        return ports.withdrawMock(intent,marker);
      },
      receipt:(operationId,marker,intent)=>{
        if(intent.kind!=='withdraw'||marker.action!=='withdraw'||marker.operationId!==operationId)return Promise.resolve(null);
        return ports.receipt.lookupOffer(marker,intent);
      },
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<WithdrawPreparationState> { return this.currentState; }
  get recoveryState() { return syntheticBiddingRecoveryState(this.currentState); }

  async withdraw(requestId:string,bidId:string,input:WithdrawSupplierBid):Promise<WithdrawOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      if(!input||typeof input!=='object') {
        this.currentState={status:'rejected',message:'The synthetic withdrawal input could not be verified.'};return 'rejected';
      }
      const captured:WithdrawSupplierBid={...input};Object.freeze(captured);
      const outcome=await this.coordinator.execute({kind:'withdraw',requestId,bidId,input:captured});
      const messages:Record<WithdrawOutcome,string>={
        committed:'The synthetic withdrawal receipt was confirmed.',
        rejected:'The synthetic offer, withdrawal eligibility or Supplier session could not be verified.',
        unresolved:'The withdrawal outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another offer recovery is in progress.',
        'session-changed':'The session changed before the withdrawal outcome could be verified.'
      };
      this.currentState={status:outcome,message:messages[outcome]};return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The withdrawal outcome could not be verified. Keep the pending operation.'};return 'unresolved';
    }
  }
}
