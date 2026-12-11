import { syntheticAcknowledgementIntentHash, type SyntheticAcknowledgementLookup, type SyntheticAcknowledgementLookupResponse, type SyntheticAcknowledgementRecord } from '../../../../core/api/synthetic-payment-acknowledgement-receipt';
import { validOrderId } from '../../../../core/api/order-id';
import { operationFingerprint, validOperationId, type CommittedOperationReceipt, type PendingOperation } from '../../../../core/services/operation-recovery';
import type { PaymentUncertaintyFence } from '../../../../core/services/payment-uncertainty-fence';
import { PaymentAcknowledgementCoordinator, type PaymentAcknowledgementAdapter, type PaymentAcknowledgementReceiptIntent, type PaymentAcknowledgementResult } from './payment-acknowledgement-coordinator';

export type SyntheticAcknowledgementOutcome = 'acknowledged'|'rejected'|'unresolved'|'busy'|'session-changed';
export type SyntheticAcknowledgementState = {status:'idle'|'loading'|'recovered'|'rejected'|'unresolved'|'busy'|'session-changed';message:string};
export interface SyntheticAcknowledgementPorts {
  session:PaymentAcknowledgementAdapter['session'];
  readOwned:PaymentAcknowledgementAdapter['readOwned'];
  record:SyntheticAcknowledgementRecord;
  receipt:SyntheticAcknowledgementLookup;
  legacyFence:Pick<PaymentUncertaintyFence,'isBlocked'>;
  locks:PaymentAcknowledgementAdapter['locks'];
  storage:PaymentAcknowledgementAdapter['storage'];
  operationId:PaymentAcknowledgementAdapter['operationId'];
}

/** Only fixture-supplied data and durable synthetic acknowledgement evidence are accepted; funds are not verified. */
export class SyntheticPaymentAcknowledgementPreparation {
  private readonly coordinator:PaymentAcknowledgementCoordinator;
  private currentState:SyntheticAcknowledgementState={status:'idle',message:''};

  constructor(private readonly ports:SyntheticAcknowledgementPorts) {
    this.coordinator=new PaymentAcknowledgementCoordinator({
      session:()=>ports.session(),readOwned:id=>ports.readOwned(id),
      acknowledge:(id,input,marker,intent)=>{
        if(marker.action!=='supplier-payment-acknowledgement'||marker.targetId!==id.toLowerCase()||marker.expectedVersion!==null)
          throw new Error('Invalid synthetic acknowledgement operation');
        if(input.fundsReceived!==true||input.receivedAmount!==intent.amount||!/^[A-Z]{3}$/.test(intent.currency))
          throw new Error('Invalid synthetic acknowledgement intent');
        return ports.record.record({orderId:id,operationId:marker.operationId,amount:intent.amount,currency:intent.currency});
      },
      receipt:(operationId,marker,intent)=>this.lookup(operationId,marker,intent),
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<SyntheticAcknowledgementState> { return this.currentState; }

  private async lookup(operationId:string,marker:PendingOperation,intent:PaymentAcknowledgementReceiptIntent):Promise<CommittedOperationReceipt<PaymentAcknowledgementResult>|null> {
    const session=this.ports.session();
    if(!session?.supplier||session.userId!==marker.actorId||session.version!==marker.sessionVersion||
      !validOperationId(operationId)||operationId!==marker.operationId||marker.action!=='supplier-payment-acknowledgement'||
      !validOrderId(marker.targetId)||marker.expectedVersion!==null||marker.fingerprint!==await operationFingerprint(intent))return null;
    const intentHash=await syntheticAcknowledgementIntentHash(intent);
    if(!intentHash)return null;
    const value=await this.ports.receipt.lookup({orderId:marker.targetId,operationId,intentHash});
    if(!value||typeof value!=='object')return null;
    const receipt=value as Partial<SyntheticAcknowledgementLookupResponse>;
    if((receipt.status!=='recorded-synthetic'&&receipt.status!=='durable-recorded-synthetic')||typeof receipt.operationId!=='string'||!validOperationId(receipt.operationId)||
      receipt.operationId.toLowerCase()!==operationId.toLowerCase()||typeof receipt.orderId!=='string'||!validOrderId(receipt.orderId)||
      receipt.orderId.toLowerCase()!==marker.targetId.toLowerCase()||receipt.receivedAmount!==intent.amount||
      receipt.currency!==intent.currency||receipt.acknowledgement!=='AcknowledgementRecorded')return null;
    return {...marker,status:'committed',result:{orderId:marker.targetId,acknowledgement:'AcknowledgementRecorded',receivedAmount:intent.amount,currency:intent.currency}};
  }

  async acknowledge(orderId:string,amount:number):Promise<SyntheticAcknowledgementOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      if(this.ports.legacyFence.isBlocked()) {
        this.currentState={status:'unresolved',message:'A payment operation remains uncertain. Keep its pending marker.'};return 'unresolved';
      }
      const outcome=await this.coordinator.execute(orderId,amount);
      const messages:Record<SyntheticAcknowledgementOutcome,string>={
        acknowledged:'The synthetic acknowledgement was recorded; funds are not independently verified.',
        rejected:'The synthetic order, amount or Supplier session could not be verified.',
        unresolved:'The acknowledgement outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another payment recovery is in progress.',
        'session-changed':'The session changed before the acknowledgement outcome could be verified.'
      };
      this.currentState={status:outcome==='acknowledged'?'recovered':outcome,message:messages[outcome]};return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The acknowledgement outcome could not be verified. Keep the pending operation.'};return 'unresolved';
    }
  }
}
