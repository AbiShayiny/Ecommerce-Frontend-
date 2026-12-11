import { syntheticCollectionIntentHash, syntheticCollectionMethod, type SyntheticCollectionLookup, type SyntheticCollectionLookupResponse, type SyntheticCollectionRecord } from '../../../../core/api/synthetic-collection-receipt';
import { validOrderId } from '../../../../core/api/order-id';
import { operationFingerprint, validOperationId, type CommittedOperationReceipt, type PendingOperation } from '../../../../core/services/operation-recovery';
import type { PaymentUncertaintyFence } from '../../../../core/services/payment-uncertainty-fence';
import { CollectionConfirmationCoordinator, type CollectionConfirmationAdapter, type CollectionConfirmationResult, type CollectionReceiptIntent } from './collection-confirmation-coordinator';

export type SyntheticCollectionOutcome = 'recorded'|'rejected'|'unresolved'|'busy'|'session-changed';
export type SyntheticCollectionState = {status:'idle'|'loading'|'recovered'|'rejected'|'unresolved'|'busy'|'session-changed';message:string};
export interface SyntheticCollectionPorts {
  session:CollectionConfirmationAdapter['session'];
  readOwned:CollectionConfirmationAdapter['readOwned'];
  record:SyntheticCollectionRecord;
  receipt:SyntheticCollectionLookup;
  legacyFence:Pick<PaymentUncertaintyFence,'isBlocked'>;
  locks:CollectionConfirmationAdapter['locks'];
  storage:CollectionConfirmationAdapter['storage'];
  operationId:CollectionConfirmationAdapter['operationId'];
}

/** Fixture-only preparation. A recorded synthetic receipt does not verify handover. */
export class SyntheticCollectionConfirmationPreparation {
  private readonly coordinator:CollectionConfirmationCoordinator;
  private currentState:SyntheticCollectionState={status:'idle',message:''};

  constructor(private readonly ports:SyntheticCollectionPorts) {
    this.coordinator=new CollectionConfirmationCoordinator({
      session:()=>ports.session(),readOwned:id=>ports.readOwned(id),
      confirm:(id,marker,intent)=>{
        if(marker.action!=='supplier-collection-confirmation'||marker.targetId!==id.toLowerCase()||marker.expectedVersion!==null)
          throw new Error('Invalid synthetic collection operation');
        const method=syntheticCollectionMethod(intent.method);
        if(method===null||intent.amountDue<0||(intent.status!==3&&intent.status!=='Paid'))
          throw new Error('Invalid synthetic collection intent');
        return ports.record.record({orderId:id,operationId:marker.operationId,...intent});
      },
      receipt:(operationId,marker,intent)=>this.lookup(operationId,marker,intent),
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<SyntheticCollectionState> { return this.currentState; }

  private async lookup(operationId:string,marker:PendingOperation,intent:CollectionReceiptIntent):Promise<CommittedOperationReceipt<CollectionConfirmationResult>|null> {
    const session=this.ports.session();
    if(!session?.supplier||session.userId!==marker.actorId||session.version!==marker.sessionVersion||
      !validOperationId(operationId)||operationId!==marker.operationId||marker.action!=='supplier-collection-confirmation'||
      !validOrderId(marker.targetId)||marker.expectedVersion!==null||marker.fingerprint!==await operationFingerprint(intent))return null;
    const intentHash=await syntheticCollectionIntentHash(intent),method=syntheticCollectionMethod(intent.method);
    if(!intentHash||method===null)return null;
    const value=await this.ports.receipt.lookup({orderId:marker.targetId,operationId,intentHash});
    if(!value||typeof value!=='object')return null;
    const receipt=value as Partial<SyntheticCollectionLookupResponse>;
    if((receipt.status!=='recorded-synthetic'&&receipt.status!=='durable-recorded-synthetic')||typeof receipt.operationId!=='string'||!validOperationId(receipt.operationId)||
      receipt.operationId.toLowerCase()!==operationId.toLowerCase()||typeof receipt.orderId!=='string'||!validOrderId(receipt.orderId)||
      receipt.orderId.toLowerCase()!==marker.targetId.toLowerCase()||receipt.amountDue!==intent.amountDue||
      receipt.currency!==intent.currency||receipt.paymentMethod!==method||receipt.paymentStatus!==3||
      receipt.confirmation!=='PendingSecureHandoverVerification')return null;
    return {...marker,status:'committed',result:{orderId:marker.targetId,confirmation:'PendingSecureHandoverVerification'}};
  }

  async confirm(orderId:string):Promise<SyntheticCollectionOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      if(this.ports.legacyFence.isBlocked()) {
        this.currentState={status:'unresolved',message:'A payment operation remains uncertain. Keep its pending marker.'};return 'unresolved';
      }
      const outcome=await this.coordinator.execute(orderId);
      const messages:Record<SyntheticCollectionOutcome,string>={
        recorded:'The synthetic collection receipt was recorded; physical handover is not verified.',
        rejected:'The synthetic order, payment, readiness or Supplier session could not be verified.',
        unresolved:'The collection outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another collection recovery is in progress.',
        'session-changed':'The session changed before the collection outcome could be verified.'
      };
      this.currentState={status:outcome==='recorded'?'recovered':outcome,message:messages[outcome]};return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The collection outcome could not be verified. Keep the pending operation.'};return 'unresolved';
    }
  }
}
