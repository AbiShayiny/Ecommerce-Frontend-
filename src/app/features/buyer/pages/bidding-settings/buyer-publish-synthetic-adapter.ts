import type { BiddingReceiptApi } from '../../../../core/api/bidding-receipt-api';
import type { CommittedOperationReceipt, PendingOperation } from '../../../../core/services/operation-recovery';
import { syntheticBiddingRecoveryState } from '../../../../core/services/synthetic-bidding-recovery-state';
import { BuyerLifecycleCoordinator, type BuyerLifecycleAdapter } from './bidding-mutation-preparation';

export type PublishIntent = { action:'publish'; rowVersion:string };
export type PublishReceipt = CommittedOperationReceipt<{ requestId:string; rowVersion:string }>;
export type PublishOutcome = 'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed';
export type PublishPreparationState = { status:'idle'|'loading'|PublishOutcome; message:string };

/** Test-only ports. The mock must commit its synthetic receipt before returning it. */
export interface SyntheticBuyerPublishPorts {
  session:BuyerLifecycleAdapter['session'];
  readOwned:BuyerLifecycleAdapter['readOwned'];
  publishMock(requestId:string,intent:PublishIntent,marker:PendingOperation):Promise<PublishReceipt>;
  receipt:Pick<BiddingReceiptApi,'lookupPublish'>;
  locks:BuyerLifecycleAdapter['locks'];
  storage:BuyerLifecycleAdapter['storage'];
  operationId:BuyerLifecycleAdapter['operationId'];
}

/** Synthetic preparation only: never inject this into the production bidding controls. */
export class SyntheticBuyerPublishPreparation {
  private readonly coordinator:BuyerLifecycleCoordinator;
  private currentState:PublishPreparationState={status:'idle',message:''};

  constructor(ports:SyntheticBuyerPublishPorts) {
    this.coordinator=new BuyerLifecycleCoordinator({
      session:()=>ports.session(),
      readOwned:id=>ports.readOwned(id),
      dispatch:(id,intent,marker)=>{
        if(intent.action!=='publish'||marker.action!=='publish'||marker.targetId!==id||marker.expectedVersion!==intent.rowVersion)
          throw new Error('Invalid synthetic publish operation');
        return ports.publishMock(id,intent,marker);
      },
      receipt:(operationId,marker,intent)=>{
        if(intent.action!=='publish'||marker.action!=='publish'||marker.operationId!==operationId)return Promise.resolve(null);
        return ports.receipt.lookupPublish(marker,intent);
      },
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<PublishPreparationState> { return this.currentState; }
  get recoveryState() { return syntheticBiddingRecoveryState(this.currentState); }

  async publish(requestId:string,rowVersion:string):Promise<PublishOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      const outcome=await this.coordinator.execute(requestId,{action:'publish',rowVersion});
      const messages:Record<PublishOutcome,string>={
        confirmed:'The synthetic publish receipt was confirmed.',
        rejected:'The draft or Buyer session could not be verified.',
        unresolved:'The publish outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another publish recovery is in progress.',
        'session-changed':'The session changed before the publish outcome could be verified.'
      };
      this.currentState={status:outcome,message:messages[outcome]};
      return outcome;
    } catch {
      // Unexpected errors remain uncertain; callers must not infer that the operation failed.
      this.currentState={status:'unresolved',message:'The publish outcome could not be verified. Keep the pending operation.'};
      return 'unresolved';
    }
  }
}
