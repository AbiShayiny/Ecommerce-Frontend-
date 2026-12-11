import type { BiddingReceiptApi } from '../../../../core/api/bidding-receipt-api';
import type { CommittedOperationReceipt, PendingOperation } from '../../../../core/services/operation-recovery';
import { syntheticBiddingRecoveryState } from '../../../../core/services/synthetic-bidding-recovery-state';
import { BuyerAwardCoordinator, type BuyerAwardAdapter, type PreparedAward } from './bidding-mutation-preparation';

export interface SyntheticAwardSelection { requestItemId:string; bidId:string; bidItemId:string; }
export type SyntheticAwardReceipt = CommittedOperationReceipt<{ awardId:string; biddingRequestId:string }>;
export type AwardOutcome = 'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed';
export type AwardPreparationState = { status:'idle'|'loading'|AwardOutcome; message:string };

/** Synthetic ports only; the mock must commit its synthetic receipt before returning it. */
export interface SyntheticBuyerAwardPorts {
  session:BuyerAwardAdapter['session'];
  readOwnedEligibility:BuyerAwardAdapter['readOwnedEligibility'];
  awardMock(prepared:PreparedAward,marker:PendingOperation):Promise<SyntheticAwardReceipt>;
  receipt:Pick<BiddingReceiptApi,'lookupAward'>;
  locks:BuyerAwardAdapter['locks'];
  storage:BuyerAwardAdapter['storage'];
  operationId:BuyerAwardAdapter['operationId'];
}

/** Synthetic preparation only; it neither calls the award transport nor creates orders. */
export class SyntheticBuyerAwardPreparation {
  private currentState:AwardPreparationState={status:'idle',message:''};
  constructor(private readonly ports:SyntheticBuyerAwardPorts) {}

  get state():Readonly<AwardPreparationState> { return this.currentState; }
  get recoveryState() { return syntheticBiddingRecoveryState(this.currentState); }

  async award(requestId:string,selection:readonly SyntheticAwardSelection[],paymentMethod:1|2):Promise<AwardOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      if(!Array.isArray(selection)||selection.some(item=>!item||typeof item.requestItemId!=='string'||typeof item.bidId!=='string'||typeof item.bidItemId!=='string')) {
        this.currentState={status:'rejected',message:'The synthetic award selection could not be verified.'};
        return 'rejected';
      }
      // Capture the exact intent so caller changes cannot alter an in-flight recovery.
      const selected=selection.map(item=>Object.freeze({requestItemId:item.requestItemId,bidId:item.bidId,bidItemId:item.bidItemId}));
      Object.freeze(selected);
      const ports=this.ports;
      const coordinator=new BuyerAwardCoordinator({
        session:()=>ports.session(),
        readOwnedEligibility:id=>ports.readOwnedEligibility(id),
        dispatch:(prepared,marker)=>{
          if(marker.action!=='award'||marker.targetId!==requestId||prepared.requestId!==requestId||
            marker.expectedVersion!==prepared.requestRowVersion||prepared.paymentMethod!==paymentMethod)
            throw new Error('Invalid synthetic award operation');
          return ports.awardMock(prepared,marker);
        },
        receipt:(operationId,marker,prepared)=>{
          if(!prepared||marker.action!=='award'||marker.operationId!==operationId||marker.targetId!==requestId)return Promise.resolve(null);
          // Missing prepared evidence on an old marker intentionally remains unresolved.
          return ports.receipt.lookupAward(marker,prepared,selected,paymentMethod);
        },
        locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
      });
      const outcome=await coordinator.execute(requestId,selected,paymentMethod);
      const messages:Record<AwardOutcome,string>={
        confirmed:'The synthetic award receipt was confirmed.',
        rejected:'The synthetic award selection or Buyer session could not be verified.',
        unresolved:'The award outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another award recovery is in progress.',
        'session-changed':'The session changed before the award outcome could be verified.'
      };
      this.currentState={status:outcome,message:messages[outcome]};
      return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The award outcome could not be verified. Keep the pending operation.'};
      return 'unresolved';
    }
  }
}
