import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { AuthenticationApi } from './authentication-api';
import { AssistantApi } from './assistant-api';
import { AssistantMessageCoordinator } from '../services/assistant-message-coordinator';
import { operationFingerprint, PendingOperation } from '../services/operation-recovery';
import { BuyerOrdersApi } from './buyer-orders-api';
import { SupplierOrdersApi } from './supplier-orders-api';
import { PaymentReferenceRecoveryCoordinator } from '../../features/buyer/pages/payment-reference/payment-reference-recovery-coordinator';
import { PaymentAcknowledgementCoordinator } from '../../features/supplier/pages/orders/payment-acknowledgement-coordinator';
import { CollectionConfirmationCoordinator } from '../../features/supplier/pages/orders/collection-confirmation-coordinator';

declare const process:{env:Record<string,string|undefined>};
const config=JSON.parse(process.env['BIDLIFY_PROVIDER_ACCEPTANCE']??'null') as null|{url:string;email:string;bridgeKey:string;buyer:string;other:string;priorToken:string;otherToken:string;conversation:string;supplier:string;supplierToken:string;otherSupplierToken:string;paymentOrder:string;collectionOrder:string};

describe.skipIf(!config)('isolated frontend authentication transport',()=>{
 it.each(['buyer-reference','supplier-ack','collection'] as const)('%s retains an uncertain marker after real owned order reads',async kind=>{
  const c=config!,buyer=kind==='buyer-reference',id=kind==='collection'?c.collectionOrder:c.paymentOrder, actor=buyer?c.buyer:c.supplier;
  let token=buyer?c.priorToken:c.supplierToken,dispatches=0;
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(r,n)=>n(r.clone({setHeaders:{'X-Synthetic-Bridge':c.bridgeKey,Authorization:`Bearer ${token}`}}))])),
   {provide:ApiUrl,useValue:{resolve:(p:string)=>`${c.url}/api/${p}`}}]});
  const buyerApi=TestBed.inject(BuyerOrdersApi),supplierApi=TestBed.inject(SupplierOrdersApi),order=buyer?await firstValueFrom(buyerApi.detail(id)):await firstValueFrom(supplierApi.detail(id));
  expect(order.orderId).toBe(id);expect(order.total).toBe(10);expect(order.currency).toBe('LKR');expect(order.payment?.amountDue).toBe(10);
  if(kind==='collection'){expect([3,'Paid']).toContain(order.payment?.status);expect(order.fulfillmentProgress).toBe('ReadyForCollection');}
  const values=new Map<string,string>();
  const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);},key:(i:number)=>[...values.keys()][i]??null,get length(){return values.size;}};
  const locks={request:((_n:unknown,_o:unknown,cb:(l:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']};
  const intent=buyer?{reference:'synthetic-reference',amountDue:10,currency:'LKR'}:kind==='supplier-ack'?{amount:10,currency:'LKR'}:{amountDue:10,currency:'LKR',method:order.payment!.method,status:order.payment!.status};
  const action=buyer?'payment-reference':kind==='supplier-ack'?'supplier-payment-acknowledgement':'supplier-collection-confirmation';
  const key=buyer?`bidlify-payment-reference:${actor}:${id}`:kind==='supplier-ack'?`bidlify-payment-ack:${actor}:${id}`:`bidlify-collection-confirmation:${actor}:${id}`;
  const marker:PendingOperation={actorId:actor,sessionVersion:1,targetId:id,action,fingerprint:await operationFingerprint(intent),expectedVersion:null,operationId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
  values.set(key,JSON.stringify(marker));
  const never=async()=>{dispatches++;throw new Error('disabled');};
  const readBuyer=async()=>await firstValueFrom(buyerApi.detail(id));const readSupplier=async()=>await firstValueFrom(supplierApi.detail(id));
  const result=buyer?()=>new PaymentReferenceRecoveryCoordinator({session:()=>({userId:actor,version:1,buyer:true}),readOwned:readBuyer,submit:never,receipt:async()=>null,storage,locks,operationId:()=>marker.operationId}).execute(id,'synthetic-reference'):
   kind==='supplier-ack'?()=>new PaymentAcknowledgementCoordinator({session:()=>({userId:actor,version:1,supplier:true}),readOwned:readSupplier,acknowledge:never,receipt:async()=>null,storage,locks,operationId:()=>marker.operationId}).execute(id,10):
   ()=>new CollectionConfirmationCoordinator({session:()=>({userId:actor,version:1,supplier:true}),readOwned:readSupplier,confirm:never,receipt:async()=>null,storage,locks,operationId:()=>marker.operationId}).execute(id);
  expect(await result()).toBe('unresolved');expect(await result()).toBe('unresolved');expect(values.has(key)).toBe(true);expect(dispatches).toBe(0);
  token=buyer?c.otherToken:c.otherSupplierToken;
  await expect(buyer?firstValueFrom(buyerApi.detail(id)):firstValueFrom(supplierApi.detail(id))).rejects.toMatchObject({status:404});
 });
 it('keeps an uncertain Assistant message unresolved after an owned real history read',async()=>{
  const c=config!;let token=c.priorToken,actor=c.buyer,dispatches=0;
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(r,n)=>n(r.clone({setHeaders:{'X-Synthetic-Bridge':c.bridgeKey,Authorization:`Bearer ${token}`}}))])),
   {provide:ApiUrl,useValue:{resolve:(p:string)=>`${c.url}/api/${p}`}}]});
  const api=TestBed.inject(AssistantApi), values=new Map<string,string>();
  const marker:PendingOperation={actorId:actor,sessionVersion:1,targetId:c.conversation,action:'assistant-message',fingerprint:await operationFingerprint({message:'Synthetic question'}),expectedVersion:null,operationId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
  const key=`bidlify-assistant-message:${actor}:${c.conversation}`;values.set(key,JSON.stringify(marker));
  const coordinator=new AssistantMessageCoordinator({session:()=>({userId:actor,version:1,buyer:true}),
   readOwnedConversation:async id=>{try{return await firstValueFrom(api.history(id));}catch{return null;}},
   submit:async()=>{dispatches++;throw new Error('disabled');},receipt:async()=>null,
   storage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v);},removeItem:k=>{values.delete(k);}},
   locks:{request:((_n:unknown,_o:unknown,cb:(l:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']},operationId:()=>marker.operationId,timeoutMs:1000});
  expect(await coordinator.send(c.conversation,'Synthetic question')).toBe('unresolved');
  expect(await coordinator.send(c.conversation,'Synthetic question')).toBe('unresolved');
  expect(values.has(key)).toBe(true);expect(dispatches).toBe(0);
  token=c.otherToken;actor=c.other;
  await expect(firstValueFrom(api.history(c.conversation))).rejects.toMatchObject({status:404});
  expect(await coordinator.send(c.conversation,'Synthetic question')).toBe('rejected');expect(dispatches).toBe(0);
 });
 it('requests and confirms a synthetic reset without exposing the in-memory delivery token',async()=>{
  const c=config!;
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(r,n)=>n(r.clone({setHeaders:{'X-Synthetic-Bridge':c.bridgeKey}}))])),{provide:ApiUrl,useValue:{resolve:(p:string)=>`${c.url}/api/${p}`}}]});
  const api=TestBed.inject(AuthenticationApi);
  const generic=await firstValueFrom(api.requestPasswordReset(c.email));
  const unknown=await firstValueFrom(api.requestPasswordReset('unknown-synthetic@integration.test'));
  expect(generic).toEqual(unknown);
  const {token}=await (await fetch(`${c.url}/fixture/reset-token`,{headers:{'X-Synthetic-Bridge':c.bridgeKey}})).json() as {token:string};
  const confirmation={email:c.email,token,newPassword:'Synthetic-Reset-2026!',confirmPassword:'Synthetic-Reset-2026!'};
  await expect(firstValueFrom(api.confirmPasswordReset({...confirmation,token:'invalid-token'}))).rejects.toMatchObject({status:400});
  await expect(firstValueFrom(api.confirmPasswordReset({...confirmation,newPassword:'short',confirmPassword:'short'}))).rejects.toMatchObject({status:400});
  expect((await firstValueFrom(api.confirmPasswordReset(confirmation))).message).toBe('Password reset successfully. Please sign in again.');
  await expect(firstValueFrom(api.confirmPasswordReset(confirmation))).rejects.toMatchObject({status:400});
 },15000);
 it('binds synthetic Google challenges to a browser and rejects replay',async()=>{
  const c=config!;let browser='one';
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(r,n)=>n(r.clone({setHeaders:{'X-Synthetic-Browser':browser,'X-Synthetic-Bridge':c.bridgeKey}}))])),
   {provide:ApiUrl,useValue:{resolve:(p:string)=>`${c.url}/api/${p}`}}]});
  const api=TestBed.inject(AuthenticationApi), challenge=await firstValueFrom(api.googleChallenge());
  expect(Date.parse(challenge.expiresAtUtc)).toBeGreaterThan(Date.now());
  const credential=`synthetic-google|subject-acceptance|synthetic-google-acceptance@integration.test|${challenge.nonce}|Synthetic Buyer`;
  browser='other';await expect(firstValueFrom(api.googleSignIn(credential))).rejects.toMatchObject({status:401});
  browser='one';await expect(firstValueFrom(api.googleSignIn('invalid-synthetic-credential'))).rejects.toMatchObject({status:401});
  const result=await firstValueFrom(api.googleSignIn(credential));expect(result.role).toBe('Buyer');
  await expect(firstValueFrom(api.googleSignIn(credential))).rejects.toMatchObject({status:401});
 });
});
