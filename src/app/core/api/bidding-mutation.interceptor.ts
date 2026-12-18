import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, concatMap, defer, finalize, from, map, of, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { BiddingMutationCoordinator } from '../services/bidding-mutation-coordinator';
import { ApiUrl } from './api-url';
import { validOrderId } from './buyer-orders-api';

type Target={feature:'buyer'|'supplier';resourceType:string;resourceId:string;mutationType:string;readUrl:string|null};
function target(method:string,url:string):Target|null {
  const path=new URL(url,globalThis.location?.origin ?? 'http://localhost').pathname;
  let m:RegExpMatchArray|null;
  if(method==='POST'&&/\/api\/buyer\/bidding\/requests\/?$/.test(path))return {feature:'buyer',resourceType:'creation',resourceId:'new',mutationType:'create',readUrl:null};
  m=path.match(/\/api\/buyer\/bidding\/requests\/([1-9][0-9]*)(?:\/(publish|cancel|extend|award)(?:\/(order))?)?\/?$/);
  if(m&&((!m[2]&&(method==='PUT'||method==='DELETE'))||(m[2]&&method==='POST'))){const action=m[3]?'conversion':m[2]??(method==='PUT'?'edit':'delete');return {feature:'buyer',resourceType:action==='award'?'award':action==='conversion'?'conversion':'request',resourceId:m[1],mutationType:action,readUrl:action==='award'?path:action==='conversion'?null:path.replace(/\/(publish|cancel|extend)\/?$/,'')};}
  m=path.match(/\/api\/supplier\/bidding\/opportunities\/([1-9][0-9]*)\/offers\/?$/);
  if(m&&method==='POST')return {feature:'supplier',resourceType:'opportunity',resourceId:m[1],mutationType:'submit',readUrl:null};
  m=path.match(/\/api\/supplier\/bidding\/offers\/([1-9][0-9]*)(?:\/(withdraw))?\/?$/);
  if(m&&((method==='PUT'&&!m[2])||(method==='POST'&&m[2])))return {feature:'supplier',resourceType:'offer',resourceId:m[1],mutationType:m[2]?'withdraw':'revise',readUrl:path.replace(/\/withdraw\/?$/,'')};
  return null;
}

/** The claim is committed before forwarding HTTP. Ambiguous outcomes remain locked. */
export const biddingMutationInterceptor:HttpInterceptorFn=(request,next)=>{
  const api=inject(ApiUrl);if(!api.isApiUrl(request.url))return next(request);
  const t=target(request.method,request.url);if(!t)return next(request);
  const auth=inject(AuthService),coordinator=inject(BiddingMutationCoordinator),http=inject(HttpClient),session=auth.session(),version=auth.sessionVersion();
  if(session.status!=='authenticated'||session.role.toLowerCase()!==t.feature)return throwError(()=>new HttpErrorResponse({status:403,statusText:'Bidding authentication required'}));
  const current=()=>{const s=auth.session();return s.status==='authenticated'&&s.userId===session.userId&&auth.sessionVersion()===version;};
  return defer(()=>from(coordinator.claim(session.userId,t.feature,t.resourceType,t.resourceId,t.mutationType))).pipe(switchMap(claim=>{
    if(!current())return from(coordinator.release(claim)).pipe(switchMap(()=>throwError(()=>new HttpErrorResponse({status:401}))));
    let settled=false;
    const heartbeat=setInterval(()=>{if(current())void coordinator.heartbeat(claim).catch(()=>{});},10000);
    // trackingId is committed with the fenced IndexedDB claim before the HTTP request.
    // Reusing that claim on a retry therefore reuses the exact Backend idempotency key.
    const keyedRequest=request.clone({setHeaders:{'Idempotency-Key':claim.trackingId}});
    return next(keyedRequest).pipe(concatMap(event=>{
      if(!(event instanceof HttpResponse))return of(event);
      if(t.mutationType==='delete'&&event.status===204&&current())return from(coordinator.release(claim)).pipe(map(()=>{settled=true;return event;}));
      if(t.mutationType==='conversion'&&event.status===200&&current()){
        const value=event.body as {biddingRequestId?:number;awardId?:number;status?:string;orders?:{orderId?:string}[]}|null;
        if(value&&Number.isSafeInteger(value.biddingRequestId)&&String(value.biddingRequestId)===t.resourceId&&Number.isSafeInteger(value.awardId)&&value.awardId!>0&&value.status==='Converted'&&Array.isArray(value.orders)&&value.orders.length>0&&value.orders.every(o=>typeof o.orderId==='string'&&validOrderId(o.orderId)))return from(coordinator.completeConversion(claim,value.orders.map(o=>o.orderId!))).pipe(map(()=>{settled=true;return event;}));
      }
      // A confirmed response is retained until a fresh read confirms the returned version.
      const body=event.body as {id?:number;rowVersion?:string;requestRowVersion?:string;awardRowVersion?:string}|null;
      const readUrl=t.readUrl??(t.mutationType==='create'&&Number.isSafeInteger(body?.id)?`${request.url}/${body!.id}`:t.mutationType==='submit'&&Number.isSafeInteger(body?.id)?api.resolve(`supplier/bidding/offers/${body!.id}`):null);
      const expected=body?.rowVersion??body?.requestRowVersion??body?.awardRowVersion;
      if(!readUrl||!expected||!current())return from(coordinator.uncertain(claim)).pipe(map(()=>{settled=true;return event;}));
      const absoluteReadUrl=new URL(readUrl,new URL(request.url,globalThis.location?.origin ?? 'http://localhost').origin).toString();
      return http.get<{rowVersion?:string;awardRowVersion?:string}>(absoluteReadUrl).pipe(
        catchError(()=>of(null)),
        concatMap(value=>from(current()&&value&&(value.rowVersion??value.awardRowVersion)===expected?coordinator.release(claim):coordinator.uncertain(claim))),
        map(()=>{settled=true;return event;})
      );
    }),catchError(error=>{
      const definitive=error instanceof HttpErrorResponse&&[400,403,422].includes(error.status)&&current();
      return from(definitive?coordinator.release(claim):coordinator.uncertain(claim)).pipe(concatMap(()=>{settled=true;return throwError(()=>error);}));
    }),finalize(()=>{clearInterval(heartbeat);if(!settled)void coordinator.uncertain(claim).catch(()=>{});}));
  }),catchError(error=>throwError(()=>error instanceof HttpErrorResponse?error:new HttpErrorResponse({status:423,statusText:'A bidding change is unresolved or storage is unavailable'}))));
};
