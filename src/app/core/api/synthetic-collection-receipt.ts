import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { validOrderId } from './order-id';
import { validOperationId } from '../services/operation-recovery';
import { syntheticPaymentFixtureLookup, syntheticPaymentFixtureOrigin, syntheticPaymentMinorUnits, type SyntheticPaymentReferenceLookupRequest } from './synthetic-payment-reference-receipt';
import type { CollectionReceiptIntent } from '../../features/supplier/pages/orders/collection-confirmation-coordinator';

export type SyntheticCollectionLookupRequest = SyntheticPaymentReferenceLookupRequest;
export interface SyntheticCollectionLookupResponse {
  status:'recorded-synthetic'|'durable-recorded-synthetic'; operationId:string; orderId:string; amountDue:number; currency:string;
  paymentMethod:1|2; paymentStatus:3; confirmation:'PendingSecureHandoverVerification';
}
export interface SyntheticCollectionLookup { lookup(request:SyntheticCollectionLookupRequest):Promise<unknown|null>; }
export interface SyntheticCollectionRecordRequest extends CollectionReceiptIntent {
  orderId:string; operationId:string;
}
export interface SyntheticCollectionRecord { record(request:SyntheticCollectionRecordRequest):Promise<void>; }

export function syntheticCollectionMethod(method:number|string):1|2|null {
  return method===1||method==='OnlinePaymentAndCollect'?1:method===2||method==='PayOnCollection'?2:null;
}

/** Binds a fixture-only intent; this digest does not verify physical handover. */
export async function syntheticCollectionIntentHash(intent:CollectionReceiptIntent):Promise<string|null> {
  const minor=syntheticPaymentMinorUnits(intent.amountDue,intent.currency),method=syntheticCollectionMethod(intent.method);
  if(minor===null||method===null||(intent.status!==3&&intent.status!=='Paid'))return null;
  const bytes=new TextEncoder().encode(`bidlify-synthetic-collection-v1\n${intent.currency}\n${minor}\n${method}\n3\nPendingSecureHandoverVerification`);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}

export async function syntheticCollectionFixtureRecord(http:HttpClient,origin:string,request:SyntheticCollectionRecordRequest):Promise<void> {
  const method=syntheticCollectionMethod(request.method);
  if(!validOrderId(request.orderId)||!validOperationId(request.operationId)||method===null||
    await syntheticCollectionIntentHash(request)===null)throw new Error('Invalid synthetic collection operation');
  const root=syntheticPaymentFixtureOrigin(origin),order=encodeURIComponent(request.orderId),operation=encodeURIComponent(request.operationId);
  await firstValueFrom(http.put<unknown>(`${root}/__synthetic/api/supplier/orders/${order}/pickup/durable-collection-operations/${operation}`,{
    amountDue:request.amountDue,currency:request.currency,paymentMethod:method
  }));
}

/** Explicitly constructed transport for the opt-in loopback fixture. */
export class SyntheticCollectionReceiptTransport implements SyntheticCollectionLookup {
  private readonly origin:string;
  constructor(private readonly http:HttpClient,origin:string) { this.origin=syntheticPaymentFixtureOrigin(origin); }
  lookup(request:SyntheticCollectionLookupRequest):Promise<unknown|null> {
    return syntheticPaymentFixtureLookup(this.http,this.origin,'collection',request);
  }
}

/** Explicit fixture transport for the durable synthetic collection path. */
export class SyntheticDurableCollectionReceiptTransport implements SyntheticCollectionLookup, SyntheticCollectionRecord {
  private readonly origin:string;
  constructor(private readonly http:HttpClient,origin:string) { this.origin=syntheticPaymentFixtureOrigin(origin); }
  async lookup(request:SyntheticCollectionLookupRequest):Promise<unknown|null> {
    return syntheticPaymentFixtureLookup(this.http,this.origin,'durable-collection',request);
  }
  async record(request:SyntheticCollectionRecordRequest):Promise<void> {
    return syntheticCollectionFixtureRecord(this.http,this.origin,request);
  }
}
