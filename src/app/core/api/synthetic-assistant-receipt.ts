import { HttpClient } from '@angular/common/http';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import { safeText, trimDotNet } from './bidding-receipt-api';
import { syntheticPaymentFixtureOrigin } from './synthetic-payment-reference-receipt';
import { validOperationId } from '../services/operation-recovery';
import type { AssistantSubmission } from './assistant-api';

export interface SyntheticAssistantLookupRequest { conversationId:string; operationId:string; intentHash:string; }
export interface SyntheticAssistantLookupResponse {
  status:'committed-synthetic'|'durable-committed-synthetic'; operationId:string; conversationId:string; intentHash:string; result:AssistantSubmission;
}
export interface SyntheticAssistantReceiptLookup { lookup(request:SyntheticAssistantLookupRequest):Promise<unknown|null>; }
export interface SyntheticAssistantRecordRequest {
  conversationId:string; operationId:string; message:string; result:AssistantSubmission;
}
export interface SyntheticAssistantReceiptRecord { record(request:SyntheticAssistantRecordRequest):Promise<void>; }

const conversationIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function syntheticAssistantIntentHash(message:string):Promise<string|null> {
  if(typeof message!=='string'||!message||message.length>2000||message!==message.trim()||message!==trimDotNet(message)||!safeText(message))return null;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(message));
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function syntheticAssistantFixtureRecord(http:HttpClient,origin:string,request:SyntheticAssistantRecordRequest):Promise<void> {
  if(!conversationIdPattern.test(request.conversationId)||!validOperationId(request.operationId)||
    typeof request.message!=='string'||!request.message.startsWith('synthetic:')||
    await syntheticAssistantIntentHash(request.message)===null||
    typeof request.result?.conversationId!=='string'||request.result.conversationId.toLowerCase()!==request.conversationId.toLowerCase()||
    typeof request.result?.buyerMessage?.content!=='string'||request.result.buyerMessage.content!==request.message||
    typeof request.result?.assistantMessage?.content!=='string'||!request.result.assistantMessage.content.startsWith('synthetic:'))throw new Error('Invalid synthetic assistant operation');
  const path=`/__synthetic/api/assistant/conversations/${encodeURIComponent(request.conversationId)}/durable-operations/${encodeURIComponent(request.operationId)}`;
  await firstValueFrom(http.put<unknown>(`${syntheticPaymentFixtureOrigin(origin)}${path}`,{
    message:request.message,result:request.result
  }));
}

/** Fixture-only loopback transport, authenticated through the caller's existing test client. */
export class SyntheticAssistantReceiptTransport implements SyntheticAssistantReceiptLookup {
  private readonly origin:string;
  constructor(private readonly http:HttpClient,origin:string) { this.origin=syntheticPaymentFixtureOrigin(origin); }
  async lookup(request:SyntheticAssistantLookupRequest):Promise<unknown|null> {
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(request.conversationId)||
      !validOperationId(request.operationId)||!/^[a-f0-9]{64}$/.test(request.intentHash))return null;
    const path=`/__synthetic/api/assistant/conversations/${encodeURIComponent(request.conversationId)}/operations/${encodeURIComponent(request.operationId)}`;
    return firstValueFrom(this.http.get<unknown>(`${this.origin}${path}`,{headers:{'Synthetic-Intent-Hash':request.intentHash}})
      .pipe(catchError(error=>error?.status===404?of(null):throwError(()=>error))));
  }
}

/** Explicit fixture transport for the durable synthetic Assistant receipt path. */
export class SyntheticDurableAssistantReceiptTransport implements SyntheticAssistantReceiptLookup, SyntheticAssistantReceiptRecord {
  private readonly origin:string;
  constructor(private readonly http:HttpClient,origin:string) { this.origin=syntheticPaymentFixtureOrigin(origin); }
  async lookup(request:SyntheticAssistantLookupRequest):Promise<unknown|null> {
    if(!conversationIdPattern.test(request.conversationId)||!validOperationId(request.operationId)||!/^[a-f0-9]{64}$/.test(request.intentHash))return null;
    const path=`/__synthetic/api/assistant/conversations/${encodeURIComponent(request.conversationId)}/durable-operations/${encodeURIComponent(request.operationId)}`;
    return firstValueFrom(this.http.get<unknown>(`${this.origin}${path}`,{headers:{'Synthetic-Intent-Hash':request.intentHash}})
      .pipe(catchError(error=>error?.status===404?of(null):throwError(()=>error))));
  }
  async record(request:SyntheticAssistantRecordRequest):Promise<void> {
    return syntheticAssistantFixtureRecord(this.http,this.origin,request);
  }
}
