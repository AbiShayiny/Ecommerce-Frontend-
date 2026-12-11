import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { validOrderId } from './order-id';
import { validOperationId } from '../services/operation-recovery';
import { syntheticPaymentFixtureLookup, syntheticPaymentFixtureOrigin, syntheticPaymentMinorUnits, type SyntheticPaymentReferenceLookupRequest } from './synthetic-payment-reference-receipt';
import type { PaymentAcknowledgementReceiptIntent } from '../../features/supplier/pages/orders/payment-acknowledgement-coordinator';

export type SyntheticAcknowledgementLookupRequest = SyntheticPaymentReferenceLookupRequest;
export interface SyntheticAcknowledgementLookupResponse {
  status:'recorded-synthetic'|'durable-recorded-synthetic'; operationId:string; orderId:string; receivedAmount:number; currency:string;
  acknowledgement:'AcknowledgementRecorded';
}
export interface SyntheticAcknowledgementLookup { lookup(request:SyntheticAcknowledgementLookupRequest):Promise<unknown|null>; }
export interface SyntheticAcknowledgementRecordRequest extends PaymentAcknowledgementReceiptIntent {
  orderId:string; operationId:string;
}
export interface SyntheticAcknowledgementRecord { record(request:SyntheticAcknowledgementRecordRequest):Promise<void>; }

/** The digest binds a fixture-only acknowledgement intent; it is not proof of funds. */
export async function syntheticAcknowledgementIntentHash(intent:PaymentAcknowledgementReceiptIntent):Promise<string|null> {
  const minor=syntheticPaymentMinorUnits(intent.amount,intent.currency);
  if(minor===null)return null;
  const bytes=new TextEncoder().encode(`bidlify-synthetic-supplier-acknowledgement-v1\n${intent.currency}\n${minor}\nfundsReceived:true`);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}

export async function syntheticAcknowledgementFixtureRecord(http:HttpClient,origin:string,request:SyntheticAcknowledgementRecordRequest):Promise<void> {
  if(!validOrderId(request.orderId)||!validOperationId(request.operationId)||
    await syntheticAcknowledgementIntentHash(request)===null)throw new Error('Invalid synthetic acknowledgement operation');
  const root=syntheticPaymentFixtureOrigin(origin),order=encodeURIComponent(request.orderId),operation=encodeURIComponent(request.operationId);
  await firstValueFrom(http.put<unknown>(`${root}/__synthetic/api/supplier/orders/${order}/payment/durable-acknowledgement-operations/${operation}`,{
    receivedAmount:request.amount,currency:request.currency
  }));
}

/** Explicitly constructed transport for the opt-in loopback fixture. */
export class SyntheticAcknowledgementReceiptTransport implements SyntheticAcknowledgementLookup {
  private readonly origin:string;
  constructor(private readonly http:HttpClient,origin:string) { this.origin=syntheticPaymentFixtureOrigin(origin); }
  lookup(request:SyntheticAcknowledgementLookupRequest):Promise<unknown|null> {
    return syntheticPaymentFixtureLookup(this.http,this.origin,'acknowledgement',request);
  }
}

/** Explicit fixture transport for the durable synthetic acknowledgement path. */
export class SyntheticDurableAcknowledgementReceiptTransport implements SyntheticAcknowledgementLookup, SyntheticAcknowledgementRecord {
  private readonly origin:string;
  constructor(private readonly http:HttpClient,origin:string) { this.origin=syntheticPaymentFixtureOrigin(origin); }
  async lookup(request:SyntheticAcknowledgementLookupRequest):Promise<unknown|null> {
    return syntheticPaymentFixtureLookup(this.http,this.origin,'durable-acknowledgement',request);
  }
  async record(request:SyntheticAcknowledgementRecordRequest):Promise<void> {
    return syntheticAcknowledgementFixtureRecord(this.http,this.origin,request);
  }
}
