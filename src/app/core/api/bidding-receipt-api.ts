import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import { ApiUrl } from './api-url';
import { CommittedOperationReceipt, operationFingerprint, PendingOperation, validOperationId } from '../services/operation-recovery';
import type { LifecycleIntent, PreparedAward } from '../../features/buyer/pages/bidding-settings/bidding-mutation-preparation';
import type { OfferIntent } from '../../features/supplier/pages/bidding/offer-mutation-coordinator';
import type { SupplierBid, SupplierBidItemInput } from './supplier-bidding-api';

const validLong=(id:string)=>typeof id==='string'&&/^[1-9][0-9]{0,18}$/.test(id)&&BigInt(id)<=9223372036854775807n;
const safeText=(value:string|null)=>value===null||typeof value==='string'&&!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(value);
// System.Text.Json's default encoder escapes non-ASCII and HTML-sensitive characters.
const quoted=(value:string|null):string=>{
  if(value===null)return 'null';
  let out='"';
  for(let i=0;i<value.length;i++){
    const code=value.charCodeAt(i),c=value[i];
    if(c==='\\')out+='\\\\';
    else if(code===8)out+='\\b';else if(code===9)out+='\\t';else if(code===10)out+='\\n';else if(code===12)out+='\\f';else if(code===13)out+='\\r';
    else if(code<32||code>126||'"&\'+<>`'.includes(c))out+='\\u'+code.toString(16).toUpperCase().padStart(4,'0');
    else out+=c;
  }
  return out+'"';
};
const decimalText=(value:number):string|null=>{
  if(!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER)return null;
  const s=JSON.stringify(value),match=/^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(s);
  if(!match)return null;
  const digits=match[2]+(match[3]??''),point=match[2].length+Number(match[4]??0);
  const expanded=point<=0?'0.'+'0'.repeat(-point)+digits:point>=digits.length?digits+'0'.repeat(point-digits.length):digits.slice(0,point)+'.'+digits.slice(point);
  if((expanded.split('.')[1]?.length??0)>28||digits.replace(/^0+/,'').length>29)return null;
  return match[1]+expanded;
};
// Byte arrays are Base64-encoded by System.Text.Json without the string encoder.
const binary=(value:string)=>JSON.stringify(value);
// Eight bytes encode to eleven Base64 characters; the final character has two zero pad bits.
const safeVersion=(value:string)=>typeof value==='string'&&/^[A-Za-z0-9+/]{10}[AEIMQUYcgkosw048]=$/.test(value);
// String.Trim() in .NET uses Unicode whitespace, which differs from JavaScript trim().
const trimDotNet=(value:string)=>value.replace(/^[\u0009-\u000D\u0020\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+|[\u0009-\u000D\u0020\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+$/g,'');
function supplierItems(items:SupplierBidItemInput[]):string|null {
  if(!Array.isArray(items)||items.length===0||items.some(i=>!validLong(i.biddingRequestItemId)||
    ![i.productId,i.quantity,i.warrantyMonths,i.deliveryDays].every(Number.isSafeInteger)||decimalText(i.unitPrice)===null||
    !safeText(i.specifications)||!safeText(i.terms)))return null;
  return '['+items.map(i=>`{"BiddingRequestItemId":${i.biddingRequestItemId},"ProductId":${i.productId},"Quantity":${i.quantity},"UnitPrice":${decimalText(i.unitPrice)},"WarrantyMonths":${i.warrantyMonths},"DeliveryDays":${i.deliveryDays},"Specifications":${quoted(i.specifications)},"Terms":${quoted(i.terms)}}`).join(',')+']';
}

// Synthetic recovery boundary. It is not registered with any production mutation control.
@Injectable({providedIn:'root'})
export class BiddingReceiptApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  async lookupPublish(marker:PendingOperation, intent:{action:'publish';rowVersion:string}):Promise<CommittedOperationReceipt<{requestId:string;rowVersion:string}>|null> {
    return this.lookupLifecycle(marker,intent);
  }
  async lookupLifecycle(marker:PendingOperation, intent:LifecycleIntent):Promise<CommittedOperationReceipt<{requestId:string;rowVersion:string}>|null> {
    const id=marker.targetId;
    if(!validOperationId(marker.operationId)||marker.action!==intent.action||marker.expectedVersion!==intent.rowVersion||
      !safeVersion(intent.rowVersion)||
      !/^[1-9][0-9]{0,18}$/.test(id)||BigInt(id)>9223372036854775807n||
      marker.fingerprint!==await operationFingerprint(intent))return null;
    if(intent.action!=='publish'&&(typeof intent.reason!=='string'||!safeText(trimDotNet(intent.reason))))return null;
    if(intent.action==='extend'&&(!Number.isSafeInteger(intent.extensionMinutes)||intent.extensionMinutes<1||intent.extensionMinutes>2147483647))return null;
    const serialized=intent.action==='publish'?`{"action":"publish","id":${id},"rowVersion":${binary(intent.rowVersion)}}`:
      intent.action==='cancel'?`{"action":"cancel","id":${id},"rowVersion":${binary(intent.rowVersion)},"reason":${quoted(trimDotNet(intent.reason))}}`:
      `{"action":"extend","id":${id},"RowVersion":${binary(intent.rowVersion)},"ExtensionMinutes":${intent.extensionMinutes},"reason":${quoted(trimDotNet(intent.reason))}}`;
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(serialized))),x=>x.toString(16).padStart(2,'0')).join('');
    const params=new HttpParams().set('requestId',id).set('action',intent.action);
    const value=await firstValueFrom(this.http.get<unknown>(this.urls.resolve(`bidding/operations/${marker.operationId}`),{params,headers:{'Bidding-Intent-Hash':hash}}).pipe(catchError(e=>e.status===404?of(null):(()=>{throw e;})())));
    if(!value||typeof value!=='object')return null;
    const r=value as {status?:unknown;operationId?:unknown;requestId?:unknown;action?:unknown;result?:{id?:unknown;biddingRequestId?:unknown;rowVersion?:unknown}};
    const resultId=intent.action==='extend'?r.result?.biddingRequestId:r.result?.id;
    if(r.status!=='committed'||r.operationId!==marker.operationId||r.requestId!==id||r.action!==intent.action||resultId!==id||typeof r.result?.rowVersion!=='string'||!safeVersion(r.result.rowVersion))return null;
    return {...marker,status:'committed',result:{requestId:id,rowVersion:r.result.rowVersion}};
  }

  async lookupOffer(marker:PendingOperation,intent:OfferIntent):Promise<CommittedOperationReceipt<SupplierBid>|null> {
    const requestId=intent.requestId,action=`offer-${intent.kind}`;
    if(!validOperationId(marker.operationId)||!validLong(requestId)||marker.targetId!==requestId||marker.action!==intent.kind||
      marker.fingerprint!==await operationFingerprint(intent)||(intent.kind!=='submit'&&!validLong(intent.bidId)))return null;
    let serialized:string;
    if(intent.kind==='withdraw'){
      if(marker.expectedVersion!==intent.input.rowVersion||!safeVersion(intent.input.rowVersion)||typeof intent.input.reason!=='string'||!safeText(trimDotNet(intent.input.reason)))return null;
      serialized=`{"action":"offer-withdraw","id":${intent.bidId},"RowVersion":${binary(intent.input.rowVersion)},"reason":${quoted(trimDotNet(intent.input.reason))}}`;
    }else{
      const input=intent.input,items=supplierItems(input.items);
      if(!items||!safeText(input.terms)||!safeText(input.revisionReason))return null;
      if(intent.kind==='submit'){
        if(marker.expectedVersion!==null||input.rowVersion||input.revisionReason!==null)return null;
        serialized=`{"action":"offer-submit","requestId":${requestId},"Items":${items},"Terms":${quoted(input.terms)}}`;
      }else{
        if(!input.rowVersion||!safeVersion(input.rowVersion)||marker.expectedVersion!==input.rowVersion)return null;
        serialized=`{"action":"offer-revise","id":${intent.bidId},"RowVersion":${binary(input.rowVersion)},"Items":${items},"Terms":${quoted(input.terms)},"RevisionReason":${quoted(input.revisionReason)}}`;
      }
    }
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(serialized))),x=>x.toString(16).padStart(2,'0')).join('');
    const params=new HttpParams().set('requestId',requestId).set('action',action);
    const value=await firstValueFrom(this.http.get<unknown>(this.urls.resolve(`bidding/operations/${marker.operationId}`),{params,headers:{'Bidding-Intent-Hash':hash}}).pipe(catchError(e=>e.status===404?of(null):(()=>{throw e;})())));
    if(!value||typeof value!=='object')return null;
    const r=value as {status?:unknown;operationId?:unknown;requestId?:unknown;action?:unknown;result?:SupplierBid};
    if(r.status!=='committed'||r.operationId!==marker.operationId||r.requestId!==requestId||r.action!==action||
      !r.result||!validLong(r.result.id)||r.result.biddingRequestId!==requestId||
      (intent.kind!=='submit'&&r.result.id!==intent.bidId)||!safeVersion(r.result.rowVersion)||
      (intent.kind==='withdraw'?r.result.status!=='Withdrawn':r.result.status!=='Active'))return null;
    return {...marker,status:'committed',result:r.result};
  }

  async lookupAward(marker:PendingOperation,prepared:PreparedAward|null,selection:readonly {requestItemId:string;bidId:string;bidItemId:string}[],paymentMethod:1|2):Promise<CommittedOperationReceipt<{awardId:string;biddingRequestId:string}>|null> {
    if(!prepared||!validOperationId(marker.operationId)||marker.action!=='award'||!validLong(marker.targetId)||
      prepared.requestId!==marker.targetId||prepared.paymentMethod!==paymentMethod||marker.expectedVersion!==prepared.requestRowVersion||
      !safeVersion(prepared.requestRowVersion)||marker.fingerprint!==await operationFingerprint({selection,paymentMethod})||
      !Array.isArray(prepared.allocations)||prepared.allocations.length!==selection.length||prepared.allocations.length<1||prepared.allocations.length>25)return null;
    const allocations:string[]=[];
    for(let i=0;i<prepared.allocations.length;i++){
      const a=prepared.allocations[i],s=selection[i];
      if(!a||!s||a.biddingRequestItemId!==s.requestItemId||a.supplierBidId!==s.bidId||a.supplierBidItemId!==s.bidItemId||
        !validLong(a.biddingRequestItemId)||!validLong(a.supplierBidId)||!validLong(a.supplierBidItemId)||
        !Number.isSafeInteger(a.latestRevisionNumber)||a.latestRevisionNumber<1||a.latestRevisionNumber>2147483647||!safeVersion(a.quotationRowVersion))return null;
      allocations.push(`{"BiddingRequestItemId":${a.biddingRequestItemId},"SupplierBidId":${a.supplierBidId},"SupplierBidItemId":${a.supplierBidItemId},"LatestRevisionNumber":${a.latestRevisionNumber},"QuotationRowVersion":${binary(a.quotationRowVersion)}}`);
    }
    const serialized=`{"OperationId":${quoted(marker.operationId.toLowerCase())},"RequestRowVersion":${binary(prepared.requestRowVersion)},"PaymentMethod":${paymentMethod},"Allocations":[${allocations.join(',')}]}`;
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(serialized))),x=>x.toString(16).padStart(2,'0')).join('');
    const params=new HttpParams().set('requestId',marker.targetId).set('action','award');
    const value=await firstValueFrom(this.http.get<unknown>(this.urls.resolve(`bidding/operations/${marker.operationId}`),{params,headers:{'Bidding-Intent-Hash':hash}}).pipe(catchError(e=>e.status===404?of(null):(()=>{throw e;})())));
    if(!value||typeof value!=='object')return null;
    const r=value as {status?:unknown;operationId?:unknown;requestId?:unknown;action?:unknown;result?:{awardId?:unknown;biddingRequestId?:unknown}};
    if(r.status!=='committed'||r.operationId!==marker.operationId||r.requestId!==marker.targetId||r.action!=='award'||
      r.result?.biddingRequestId!==marker.targetId||typeof r.result.awardId!=='string'||!validOperationId(r.result.awardId))return null;
    return {...marker,status:'committed',result:{awardId:r.result.awardId,biddingRequestId:marker.targetId}};
  }
}
