import type { BiddingReceiptApi } from '../../../../core/api/bidding-receipt-api';
import type { CommittedOperationReceipt, PendingOperation } from '../../../../core/services/operation-recovery';
import { syntheticBiddingRecoveryState } from '../../../../core/services/synthetic-bidding-recovery-state';
import { BuyerLifecycleCoordinator, type BuyerLifecycleAdapter, type BuyerLifecycleSnapshot } from './bidding-mutation-preparation';

export type CancelIntent = { action:'cancel'; rowVersion:string; reason:string };
export type CancelReceipt = CommittedOperationReceipt<{ requestId:string; rowVersion:string }>;
export type CancelOutcome = 'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed';
export type CancelPreparationState = { status:'idle'|'loading'|CancelOutcome; message:string };

/** Synthetic ports only; the mock must commit its receipt before returning it. */
export interface SyntheticBuyerCancelPorts {
  session:BuyerLifecycleAdapter['session'];
  readOwned(requestId:string):Promise<BuyerLifecycleSnapshot & {canCancel:boolean}>;
  cancelMock(requestId:string,intent:CancelIntent,marker:PendingOperation):Promise<CancelReceipt>;
  receipt:Pick<BiddingReceiptApi,'lookupLifecycle'>;
  locks:BuyerLifecycleAdapter['locks'];
  storage:BuyerLifecycleAdapter['storage'];
  operationId:BuyerLifecycleAdapter['operationId'];
}

/** Synthetic preparation only: never inject this into production cancellation controls. */
export class SyntheticBuyerCancelPreparation {
  private readonly coordinator:BuyerLifecycleCoordinator;
  private currentState:CancelPreparationState={status:'idle',message:''};

  constructor(ports:SyntheticBuyerCancelPorts) {
    this.coordinator=new BuyerLifecycleCoordinator({
      session:()=>ports.session(),
      readOwned:id=>ports.readOwned(id),
      // Eligibility is supplied by the owned synthetic snapshot, not inferred from status alone.
      canPrepare:(snapshot,intent)=>intent.action==='cancel'&&
        (snapshot as BuyerLifecycleSnapshot & {canCancel?:boolean}).canCancel===true&&intent.reason.length<=500,
      dispatch:(id,intent,marker)=>{
        if(intent.action!=='cancel'||marker.action!=='cancel'||marker.targetId!==id||marker.expectedVersion!==intent.rowVersion)
          throw new Error('Invalid synthetic cancellation operation');
        return ports.cancelMock(id,intent,marker);
      },
      receipt:(operationId,marker,intent)=>{
        if(intent.action!=='cancel'||marker.action!=='cancel'||marker.operationId!==operationId)return Promise.resolve(null);
        return ports.receipt.lookupLifecycle(marker,intent);
      },
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<CancelPreparationState> { return this.currentState; }
  get recoveryState() { return syntheticBiddingRecoveryState(this.currentState); }

  async cancel(requestId:string,rowVersion:string,reason:string):Promise<CancelOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      const outcome=await this.coordinator.execute(requestId,{action:'cancel',rowVersion,reason});
      const messages:Record<CancelOutcome,string>={
        confirmed:'The synthetic cancellation receipt was confirmed.',
        rejected:'The request, cancellation reason or Buyer session could not be verified.',
        unresolved:'The cancellation outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another cancellation recovery is in progress.',
        'session-changed':'The session changed before the cancellation outcome could be verified.'
      };
      this.currentState={status:outcome,message:messages[outcome]};
      return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The cancellation outcome could not be verified. Keep the pending operation.'};
      return 'unresolved';
    }
  }
}
