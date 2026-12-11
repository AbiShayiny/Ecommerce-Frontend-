import { InjectionToken } from '@angular/core';
import { syntheticPaymentReferenceIntentHash, type SyntheticPaymentReferenceLookup, type SyntheticPaymentReferenceLookupResponse, type SyntheticPaymentReferenceRecordRequest } from '../../../../core/api/synthetic-payment-reference-receipt';
import { validOrderId } from '../../../../core/api/order-id';
import { operationFingerprint, validOperationId, type CommittedOperationReceipt, type PendingOperation } from '../../../../core/services/operation-recovery';
import type { PaymentUncertaintyFence } from '../../../../core/services/payment-uncertainty-fence';
import { PaymentReferenceRecoveryCoordinator, type PaymentReferenceAdapter, type PaymentReferenceReceiptIntent, type PaymentReferenceResult } from './payment-reference-recovery-coordinator';

export type SyntheticPaymentReferenceOutcome = 'submitted'|'rejected'|'unresolved'|'busy'|'session-changed';
export type SyntheticPaymentReferenceState = {status:'idle'|'loading'|'recovered'|'rejected'|'unresolved'|'busy'|'session-changed';message:string};
export interface SyntheticPaymentReferencePorts {
  session:PaymentReferenceAdapter['session'];
  readOwned:PaymentReferenceAdapter['readOwned'];
  submitMock(request:SyntheticPaymentReferenceRecordRequest):Promise<void>;
  receipt:SyntheticPaymentReferenceLookup;
  legacyFence:Pick<PaymentUncertaintyFence,'isBlocked'>;
  locks:PaymentReferenceAdapter['locks'];
  storage:PaymentReferenceAdapter['storage'];
  operationId:PaymentReferenceAdapter['operationId'];
}

/** Only fixture-supplied data and mock submission are accepted; no real payment is verified. */
export class SyntheticPaymentReferencePreparation {
  private readonly coordinator:PaymentReferenceRecoveryCoordinator;
  private currentState:SyntheticPaymentReferenceState={status:'idle',message:''};

  constructor(private readonly ports:SyntheticPaymentReferencePorts) {
    this.coordinator=new PaymentReferenceRecoveryCoordinator({
      session:()=>ports.session(),readOwned:id=>ports.readOwned(id),
      submit:(id,reference,marker,intent)=>{
        if(marker.action!=='payment-reference'||marker.targetId!==id||marker.expectedVersion!==null)
          throw new Error('Invalid synthetic reference operation');
        if(intent.reference!==reference||intent.amountDue<0||!/^[A-Z]{3}$/.test(intent.currency))
          throw new Error('Invalid synthetic reference intent');
        return ports.submitMock({orderId:id,operationId:marker.operationId,reference,amountDue:intent.amountDue,currency:intent.currency});
      },
      receipt:(operationId,marker,intent)=>this.lookup(operationId,marker,intent),
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<SyntheticPaymentReferenceState> { return this.currentState; }

  private async lookup(operationId:string,marker:PendingOperation,intent:PaymentReferenceReceiptIntent):Promise<CommittedOperationReceipt<PaymentReferenceResult>|null> {
    const session=this.ports.session();
    if(!session?.buyer||session.userId!==marker.actorId||session.version!==marker.sessionVersion||
      !validOperationId(operationId)||operationId!==marker.operationId||marker.action!=='payment-reference'||
      !validOrderId(marker.targetId)||marker.expectedVersion!==null||
      marker.fingerprint!==await operationFingerprint(intent))return null;
    const intentHash=await syntheticPaymentReferenceIntentHash(intent);
    if(!intentHash)return null;
    const value=await this.ports.receipt.lookup({orderId:marker.targetId,operationId,intentHash});
    if(!value||typeof value!=='object')return null;
    const receipt=value as Partial<SyntheticPaymentReferenceLookupResponse>;
    if((receipt.status!=='recorded-synthetic'&&receipt.status!=='durable-recorded-synthetic')||typeof receipt.operationId!=='string'||!validOperationId(receipt.operationId)||
      receipt.operationId.toLowerCase()!==operationId.toLowerCase()||typeof receipt.orderId!=='string'||!validOrderId(receipt.orderId)||
      receipt.orderId.toLowerCase()!==marker.targetId.toLowerCase()||receipt.amountDue!==intent.amountDue||
      receipt.currency!==intent.currency||receipt.paymentStatus!=='PendingSupplierVerification')return null;
    return {...marker,status:'committed',result:{orderId:marker.targetId,status:receipt.paymentStatus,amountDue:intent.amountDue,currency:intent.currency}};
  }

  async submit(orderId:string,reference:string):Promise<SyntheticPaymentReferenceOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      if(this.ports.legacyFence.isBlocked()) {
        this.currentState={status:'unresolved',message:'A payment operation remains uncertain. Keep its pending marker.'};return 'unresolved';
      }
      const outcome=await this.coordinator.execute(orderId,reference);
      const messages:Record<SyntheticPaymentReferenceOutcome,string>={
        submitted:'The synthetic reference receipt was recorded for review; funds are not verified.',
        rejected:'The synthetic order, reference or Buyer session could not be verified.',
        unresolved:'The reference outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another payment recovery is in progress.',
        'session-changed':'The session changed before the reference outcome could be verified.'
      };
      this.currentState={status:outcome==='submitted'?'recovered':outcome,message:messages[outcome]};return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The reference outcome could not be verified. Keep the pending operation.'};return 'unresolved';
    }
  }
}

// Optional token for an explicitly composed fixture host. No production provider registers it.
export const SYNTHETIC_PAYMENT_REFERENCE = new InjectionToken<SyntheticPaymentReferencePreparation>('synthetic payment reference');
