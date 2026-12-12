import { HttpClient } from '@angular/common/http';
import { catchError, firstValueFrom, map, of, throwError } from 'rxjs';
import { safeText, trimDotNet } from './bidding-receipt-api';
import { validOrderId } from './order-id';
import { validOperationId } from '../services/operation-recovery';
import type { PaymentReferenceReceiptIntent } from '../../features/buyer/pages/payment-reference/payment-reference-recovery-coordinator';

export interface SyntheticPaymentReferenceLookupRequest { orderId:string; operationId:string; intentHash:string; }
export interface SyntheticPaymentReferenceLookupResponse {
  status:'recorded-synthetic'|'durable-recorded-synthetic'; operationId:string; orderId:string; amountDue:number; currency:string;
  paymentStatus:'PendingSupplierVerification';
}
export interface SyntheticPaymentReferenceLookup {
  lookup(request:SyntheticPaymentReferenceLookupRequest):Promise<unknown|null>;
}
export interface SyntheticPaymentReferenceRecordRequest extends PaymentReferenceReceiptIntent {
  orderId:string; operationId:string;
}
export interface SyntheticPaymentReferenceRecord {
  record(request:SyntheticPaymentReferenceRecordRequest):Promise<void>;
}

/** Shared bounded amount encoding for test-fixture payment intents. */
export function syntheticPaymentMinorUnits(amountDue:number,currency:string):string|null {
  if(typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency)||typeof amountDue!=='number'||!Number.isFinite(amountDue)||amountDue<0)return null;
  const match=/^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(String(amountDue));
  if(!match)return null;
  const minor=BigInt(match[1])*100n+BigInt((match[2]??'').padEnd(2,'0'));
  return minor>9007199254740991n?null:minor.toString();
}

/** Hash only bounded, unambiguous fixture inputs; this is not a production serialization contract. */
export async function syntheticPaymentReferenceIntentHash(intent:PaymentReferenceReceiptIntent):Promise<string|null> {
  const {reference,amountDue,currency}=intent;
  if(typeof reference!=='string'||reference.length===0||reference.length>1024||!safeText(reference)||
    reference.trim()!==reference||trimDotNet(reference)!==reference)return null;
  const minor=syntheticPaymentMinorUnits(amountDue,currency);
  if(minor===null)return null;
  const bytes=new TextEncoder().encode(`bidlify-synthetic-payment-reference-v1\n${currency}\n${minor}\n${reference}`);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}

export async function syntheticPaymentFixtureRecord(http:HttpClient,origin:string,request:SyntheticPaymentReferenceRecordRequest):Promise<void> {
  if(!validOrderId(request.orderId)||!validOperationId(request.operationId)||typeof request.reference!=='string'||!request.reference.startsWith('synthetic-')||
    await syntheticPaymentReferenceIntentHash(request)===null)throw new Error('Invalid synthetic payment reference operation');
  const root=syntheticPaymentFixtureOrigin(origin),order=encodeURIComponent(request.orderId),operation=encodeURIComponent(request.operationId);
  await firstValueFrom(http.put<unknown>(`${root}/__synthetic/api/orders/${order}/payment/durable-reference-operations/${operation}`,{
    reference:request.reference,amountDue:request.amountDue,currency:request.currency
  }).pipe(map(()=>undefined)));
}

export function syntheticPaymentFixtureOrigin(origin:string):string {
  const parsed=new URL(origin);
  if(!['http:','https:'].includes(parsed.protocol)||!['localhost','127.0.0.1','[::1]'].includes(parsed.hostname)||parsed.username||parsed.password)
    throw new Error('A loopback synthetic fixture origin is required');
  return parsed.origin;
}

export async function syntheticPaymentFixtureLookup(http:HttpClient,origin:string,kind:'reference'|'durable-reference'|'acknowledgement'|'durable-acknowledgement'|'collection'|'durable-collection',request:SyntheticPaymentReferenceLookupRequest):Promise<unknown|null> {
  if(!validOrderId(request.orderId)||!validOperationId(request.operationId)||!/^[a-f0-9]{64}$/.test(request.intentHash))return null;
  const root=syntheticPaymentFixtureOrigin(origin),order=encodeURIComponent(request.orderId),operation=encodeURIComponent(request.operationId);
  const path=kind==='reference'?`/__synthetic/api/orders/${order}/payment/reference-operations/${operation}`:
    kind==='durable-reference'?`/__synthetic/api/orders/${order}/payment/durable-reference-operations/${operation}`:
    kind==='durable-acknowledgement'?`/__synthetic/api/supplier/orders/${order}/payment/durable-acknowledgement-operations/${operation}`:
    kind==='acknowledgement'?`/__synthetic/api/supplier/orders/${order}/payment/acknowledgement-operations/${operation}`:
    kind==='durable-collection'?`/__synthetic/api/supplier/orders/${order}/pickup/durable-collection-operations/${operation}`:
    `/__synthetic/api/supplier/orders/${order}/pickup/collection-operations/${operation}`;
  return firstValueFrom(http.get<unknown>(`${root}${path}`,{headers:{'Synthetic-Intent-Hash':request.intentHash}})
    .pipe(catchError(error=>error?.status===404?of(null):throwError(()=>error))));
}

/** Explicitly constructed fixture transport. Its route exists only in the opt-in test host. */
export class SyntheticPaymentReferenceReceiptTransport implements SyntheticPaymentReferenceLookup {
  private readonly origin:string;
  constructor(private readonly http:HttpClient,origin:string) {
    this.origin=syntheticPaymentFixtureOrigin(origin);
  }
  async lookup(request:SyntheticPaymentReferenceLookupRequest):Promise<unknown|null> {
    return syntheticPaymentFixtureLookup(this.http,this.origin,'reference',request);
  }
}

/** Explicit fixture transport for the durable synthetic receipt path. */
export class SyntheticDurablePaymentReferenceReceiptTransport implements SyntheticPaymentReferenceLookup, SyntheticPaymentReferenceRecord {
  private readonly origin:string;
  constructor(private readonly http:HttpClient,origin:string) {
    this.origin=syntheticPaymentFixtureOrigin(origin);
  }
  async lookup(request:SyntheticPaymentReferenceLookupRequest):Promise<unknown|null> {
    return syntheticPaymentFixtureLookup(this.http,this.origin,'durable-reference',request);
  }
  async record(request:SyntheticPaymentReferenceRecordRequest):Promise<void> {
    return syntheticPaymentFixtureRecord(this.http,this.origin,request);
  }
}
