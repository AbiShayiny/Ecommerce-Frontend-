import { HttpClient, provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { AuthenticationApi } from './authentication-api';
import { AssistantApi } from './assistant-api';
import { SyntheticDurableAssistantReceiptTransport, syntheticAssistantIntentHash } from './synthetic-assistant-receipt';
import { SyntheticAssistantPreparation } from '../services/assistant-message-synthetic-preparation';
import { operationFingerprint, PendingOperation } from '../services/operation-recovery';
import { BuyerOrdersApi } from './buyer-orders-api';
import { SupplierOrdersApi } from './supplier-orders-api';
import { PaymentReferenceRecoveryCoordinator } from '../../features/buyer/pages/payment-reference/payment-reference-recovery-coordinator';
import { PaymentAcknowledgementCoordinator } from '../../features/supplier/pages/orders/payment-acknowledgement-coordinator';
import { CollectionConfirmationCoordinator } from '../../features/supplier/pages/orders/collection-confirmation-coordinator';
import { SyntheticDurablePaymentReferenceReceiptTransport, syntheticPaymentReferenceIntentHash } from './synthetic-payment-reference-receipt';
import { SyntheticDurableAcknowledgementReceiptTransport, syntheticAcknowledgementIntentHash } from './synthetic-payment-acknowledgement-receipt';
import { SyntheticDurableCollectionReceiptTransport, syntheticCollectionIntentHash } from './synthetic-collection-receipt';

declare const process:{env:Record<string,string|undefined>};
const config=JSON.parse(process.env['BIDLIFY_PROVIDER_ACCEPTANCE']??'null') as null|{url:string;email:string;bridgeKey:string;buyer:string;other:string;priorToken:string;otherToken:string;conversation:string;supplier:string;supplierToken:string;otherSupplierToken:string;paymentOrder:string;collectionOrder:string};

describe.skipIf(!config)('isolated frontend authentication transport',()=>{
 it.each(['buyer-reference','supplier-ack','collection'] as const)('%s records and recovers through the authenticated durable fixture',async kind=>{
  const c=config!,buyer=kind==='buyer-reference',id=kind==='collection'?c.collectionOrder:c.paymentOrder, actor=buyer?c.buyer:c.supplier;
  let token=buyer?c.priorToken:c.supplierToken,dispatches=0,sessionVersion=1;
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(r,n)=>n(r.clone({setHeaders:{'X-Synthetic-Bridge':c.bridgeKey,Authorization:`Bearer ${token}`}}))])),
   {provide:ApiUrl,useValue:{resolve:(p:string)=>`${c.url}/api/${p}`}}]});
  const http=TestBed.inject(HttpClient),buyerApi=TestBed.inject(BuyerOrdersApi),supplierApi=TestBed.inject(SupplierOrdersApi),order=buyer?await firstValueFrom(buyerApi.detail(id)):await firstValueFrom(supplierApi.detail(id));
  expect(order.orderId).toBe(id);expect(order.total).toBe(10);expect(order.currency).toBe('LKR');expect(order.payment?.amountDue).toBe(10);
  if(kind==='collection'){expect([3,'Paid']).toContain(order.payment?.status);expect(order.fulfillmentProgress).toBe('ReadyForCollection');}
  const values=new Map<string,string>();
  const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);},key:(i:number)=>[...values.keys()][i]??null,get length(){return values.size;}};
  const locks={request:((_n:unknown,_o:unknown,cb:(l:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']};
  const intent:any=buyer?{reference:'synthetic-api09-reference',amountDue:10,currency:'LKR'}:kind==='supplier-ack'?{amount:10,currency:'LKR'}:{amountDue:10,currency:'LKR',method:order.payment!.method,status:order.payment!.status};
  const action=buyer?'payment-reference':kind==='supplier-ack'?'supplier-payment-acknowledgement':'supplier-collection-confirmation';
  const operationId=kind==='buyer-reference'?'11111111-1111-4111-8111-111111111111':kind==='supplier-ack'?'22222222-2222-4222-8222-222222222222':'33333333-3333-4333-8333-333333333333';
  const duplicateOperationId=kind==='buyer-reference'?'44444444-4444-4444-8444-444444444444':kind==='supplier-ack'?'55555555-5555-4555-8555-555555555555':'66666666-6666-4666-8666-666666666666';
  const key=buyer?`bidlify-payment-reference:${actor}:${id.toLowerCase()}`:kind==='supplier-ack'?`bidlify-payment-ack:${actor}:${id.toLowerCase()}`:`bidlify-collection-confirmation:${actor}:${id.toLowerCase()}`;
  const marker:PendingOperation={actorId:actor,sessionVersion:1,targetId:id.toLowerCase(),action,fingerprint:await operationFingerprint(intent),expectedVersion:null,operationId};
  const readBuyer=async()=>await firstValueFrom(buyerApi.detail(id));const readSupplier=async()=>await firstValueFrom(supplierApi.detail(id));
  const never=async()=>{dispatches++;throw new Error('mutation dispatch forbidden');};
  if(buyer){
   const transport=new SyntheticDurablePaymentReferenceReceiptTransport(http,c.url);
   const toReceipt=async(operation:PendingOperation,request:any)=>{
    const value=await transport.lookup({orderId:id,operationId:operation.operationId,intentHash:await syntheticPaymentReferenceIntentHash(request)??''});
    return value?{...operation,status:'committed' as const,result:{orderId:id,status:2,amountDue:10,currency:'LKR'}}:null;
   };
   let receiptAvailable=false;
   const coordinator=new PaymentReferenceRecoveryCoordinator({session:()=>({userId:actor,version:sessionVersion,buyer:true}),readOwned:readBuyer,
    submit:(_,reference,operation,request)=>transport.record({...request,orderId:id,operationId:operation.operationId}),
    receipt:async(_operation,operation,request)=>receiptAvailable?await toReceipt(operation,request):null,
    storage,locks,operationId:()=>operationId});
   expect(await coordinator.execute(id,intent.reference)).toBe('unresolved');expect(values.has(key)).toBe(true);expect(dispatches).toBe(0);
   receiptAvailable=true;expect(await coordinator.execute(id,intent.reference)).toBe('submitted');expect(values.has(key)).toBe(false);
   const hash=await syntheticPaymentReferenceIntentHash(intent);expect(hash).not.toBeNull();
   const rawReceipt=await transport.lookup({orderId:id,operationId,intentHash:hash!}) as any;
   expect(rawReceipt).toMatchObject({status:'durable-recorded-synthetic',operationId,orderId:id,amountDue:10,currency:'LKR'});
   await transport.record({orderId:id,operationId,reference:intent.reference,amountDue:10,currency:'LKR'});
   await expect(transport.record({orderId:id,operationId:duplicateOperationId,reference:intent.reference,amountDue:10,currency:'LKR'})).rejects.toMatchObject({status:409});
   await expect(transport.record({orderId:id,operationId:'77777777-7777-4777-8777-777777777777',reference:intent.reference,amountDue:11,currency:'LKR'})).rejects.toMatchObject({status:404});
   await expect(transport.lookup({orderId:id,operationId,intentHash:'0'.repeat(64)})).rejects.toMatchObject({status:409});
   token=c.otherToken;expect(await transport.lookup({orderId:id,operationId,intentHash:hash!})).toBeNull();token=c.priorToken;
   values.set(key,JSON.stringify(marker));let release!:()=>void;let arrived!:()=>void;const held=new Promise<void>(r=>release=r);const reached=new Promise<void>(r=>arrived=r);
   const fenced=new PaymentReferenceRecoveryCoordinator({session:()=>({userId:actor,version:sessionVersion,buyer:true}),readOwned:readBuyer,submit:never,
    receipt:async(_operation,operation,request)=>{const value=await toReceipt(operation,request);arrived();await held;return value;},storage,locks,operationId:()=>operationId});
   const pending=fenced.execute(id,intent.reference);await reached;sessionVersion=2;release();expect(await pending).toBe('session-changed');expect(values.has(key)).toBe(true);sessionVersion=1;
  } else if(kind==='supplier-ack'){
   const transport=new SyntheticDurableAcknowledgementReceiptTransport(http,c.url);
   const readAcknowledgementOrder=async()=>order;
   let actualReceipt:any=null;
   const toReceipt=async(operation:PendingOperation)=>actualReceipt?{...operation,status:'committed' as const,result:{orderId:id,acknowledgement:'AcknowledgementRecorded' as const,receivedAmount:10,currency:'LKR'}}:null;
   const coordinator=new PaymentAcknowledgementCoordinator({session:()=>({userId:actor,version:sessionVersion,supplier:true}),readOwned:readAcknowledgementOrder,
    acknowledge:(orderId,input,operation,request)=>transport.record({orderId,operationId:operation.operationId,amount:input.receivedAmount,currency:request.currency}),
    receipt:async(_operation,operation)=>toReceipt(operation),storage,locks,operationId:()=>operationId});
   expect(await coordinator.execute(id,10)).toBe('unresolved');expect(values.has(key)).toBe(true);expect(dispatches).toBe(0);
   const hash=await syntheticAcknowledgementIntentHash(intent);expect(hash).not.toBeNull();actualReceipt=await transport.lookup({orderId:id,operationId,intentHash:hash!}) as any;
   const rawReceipt=actualReceipt;
   expect(rawReceipt).toMatchObject({status:'durable-recorded-synthetic',operationId,orderId:id,receivedAmount:10,currency:'LKR',acknowledgement:'AcknowledgementRecorded'});
   expect(await coordinator.execute(id,10)).toBe('acknowledged');expect(values.has(key)).toBe(false);
   await transport.record({orderId:id,operationId,amount:10,currency:'LKR'});
   await expect(transport.record({orderId:id,operationId:duplicateOperationId,amount:10,currency:'LKR'})).rejects.toMatchObject({status:409});
   await expect(transport.record({orderId:id,operationId:'88888888-8888-4888-8888-888888888888',amount:11,currency:'LKR'})).rejects.toMatchObject({status:404});
   await expect(transport.lookup({orderId:id,operationId,intentHash:'0'.repeat(64)})).rejects.toMatchObject({status:409});
   token=c.otherSupplierToken;expect(await transport.lookup({orderId:id,operationId,intentHash:hash!})).toBeNull();token=c.supplierToken;
   values.set(key,JSON.stringify(marker));let release!:()=>void;let arrived!:()=>void;const held=new Promise<void>(r=>release=r);const reached=new Promise<void>(r=>arrived=r);
   const fenced=new PaymentAcknowledgementCoordinator({session:()=>({userId:actor,version:sessionVersion,supplier:true}),readOwned:readAcknowledgementOrder,acknowledge:never as any,
    receipt:async(_operation,operation)=>{const value=await toReceipt(operation);arrived();await held;return value;},storage,locks,operationId:()=>operationId});
   const pending=fenced.execute(id,intent.amount);await reached;sessionVersion=2;release();expect(await pending).toBe('session-changed');expect(values.has(key)).toBe(true);sessionVersion=1;
  } else {
   const transport=new SyntheticDurableCollectionReceiptTransport(http,c.url);const payment=order.payment!;
   const toReceipt=async(operation:PendingOperation,request:any)=>{
    const value=await transport.lookup({orderId:id,operationId:operation.operationId,intentHash:await syntheticCollectionIntentHash(request)??''});
    return value?{...operation,status:'committed' as const,result:{orderId:id,confirmation:'PendingSecureHandoverVerification' as const}}:null;
   };
   let receiptAvailable=false;
   const coordinator=new CollectionConfirmationCoordinator({session:()=>({userId:actor,version:sessionVersion,supplier:true}),readOwned:readSupplier,
    confirm:(orderId,operation,request)=>transport.record({orderId,operationId:operation.operationId,amountDue:request.amountDue,currency:request.currency,method:request.method,status:request.status}),
    receipt:async(_operation,operation,request)=>receiptAvailable?await toReceipt(operation,request):null,
    storage,locks,operationId:()=>operationId});
   expect(await coordinator.execute(id)).toBe('unresolved');expect(values.has(key)).toBe(true);expect(dispatches).toBe(0);
   receiptAvailable=true;expect(await coordinator.execute(id)).toBe('recorded');expect(values.has(key)).toBe(false);
   const hash=await syntheticCollectionIntentHash(intent);expect(hash).not.toBeNull();const rawReceipt=await transport.lookup({orderId:id,operationId,intentHash:hash!}) as any;
   expect(rawReceipt).toMatchObject({status:'durable-recorded-synthetic',operationId,orderId:id,amountDue:10,currency:'LKR',paymentStatus:3,confirmation:'PendingSecureHandoverVerification'});
   await transport.record({orderId:id,operationId,amountDue:10,currency:'LKR',method:payment.method,status:payment.status});
   await expect(transport.record({orderId:id,operationId:duplicateOperationId,amountDue:10,currency:'LKR',method:payment.method,status:payment.status})).rejects.toMatchObject({status:409});
   await expect(transport.record({orderId:id,operationId:'99999999-9999-4999-8999-999999999999',amountDue:11,currency:'LKR',method:payment.method,status:payment.status})).rejects.toMatchObject({status:404});
   await expect(transport.lookup({orderId:id,operationId,intentHash:'0'.repeat(64)})).rejects.toMatchObject({status:409});
   token=c.otherSupplierToken;expect(await transport.lookup({orderId:id,operationId,intentHash:hash!})).toBeNull();token=c.supplierToken;
   values.set(key,JSON.stringify(marker));let release!:()=>void;let arrived!:()=>void;const held=new Promise<void>(r=>release=r);const reached=new Promise<void>(r=>arrived=r);
   const fenced=new CollectionConfirmationCoordinator({session:()=>({userId:actor,version:sessionVersion,supplier:true}),readOwned:readSupplier,confirm:never as any,
    receipt:async(_operation,operation,request)=>{const value=await toReceipt(operation,request);arrived();await held;return value;},storage,locks,operationId:()=>operationId});
   const pending=fenced.execute(id);await reached;sessionVersion=2;release();expect(await pending).toBe('session-changed');expect(values.has(key)).toBe(true);sessionVersion=1;
  }
  expect(dispatches).toBe(0);
  token=buyer?c.otherToken:c.otherSupplierToken;
  await expect(buyer?firstValueFrom(buyerApi.detail(id)):firstValueFrom(supplierApi.detail(id))).rejects.toMatchObject({status:404});
 });
 it('records and recovers an authenticated synthetic Assistant message with durable fencing',async()=>{
  const c=config!;let token=c.priorToken,actor=c.buyer,dispatches=0,sessionVersion=1;
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(r,n)=>n(r.clone({setHeaders:{'X-Synthetic-Bridge':c.bridgeKey,Authorization:`Bearer ${token}`}}))])),
   {provide:ApiUrl,useValue:{resolve:(p:string)=>`${c.url}/api/${p}`}}]});
  const api=TestBed.inject(AssistantApi),http=TestBed.inject(HttpClient),transport=new SyntheticDurableAssistantReceiptTransport(http,c.url);
  const values=new Map<string,string>(),key=`bidlify-assistant-message:${c.buyer}:${c.conversation.toLowerCase()}`;
  const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);}};
  const locks={request:((_n:unknown,_o:unknown,cb:(l:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']};
  const operationId='77777777-7777-4777-8777-777777777777',duplicateOperationId='88888888-8888-4888-8888-888888888888';
  const message='synthetic: recommend an isolated laptop';
  const result={conversationId:c.conversation,buyerMessage:{messageId:operationId,sequenceNumber:1,role:'Buyer' as const,content:message,createdAtUtc:new Date().toISOString()},assistantMessage:{messageId:'99999999-9999-4999-8999-999999999999',sequenceNumber:2,role:'Assistant' as const,content:'synthetic: isolated response',createdAtUtc:new Date().toISOString()},recommendations:[]};
  const readOwnedConversation=async(id:string)=>{try{return await firstValueFrom(api.history(id));}catch{return null;}};
  let preparation!:SyntheticAssistantPreparation;
  preparation=new SyntheticAssistantPreparation({session:()=>({userId:actor,version:sessionVersion,buyer:true}),readOwnedConversation,
   submitMock:async(id,text,operation)=>{dispatches++;if(dispatches===1){await transport.record({conversationId:id,operationId:operation.operationId,message:text,result});await new Promise(resolve=>setTimeout(resolve,50));}return result;},
   record:transport,receipt:transport,locks,storage,operationId:()=>operationId,timeoutMs:20,isCurrentConversation:id=>id.toLowerCase()===c.conversation.toLowerCase(),subscribeContextChanges:()=>()=>{}});
  expect(await preparation.send(c.conversation,message)).toBe('unresolved');
  expect(values.has(key)).toBe(true);expect(dispatches).toBe(1);
  expect(await preparation.send(c.conversation,message)).toBe('recovered');
  expect(values.has(key)).toBe(false);
  const hash=await syntheticAssistantIntentHash(message);expect(hash).not.toBeNull();
  expect(await transport.lookup({conversationId:c.conversation,operationId,intentHash:hash!})).toMatchObject({status:'durable-committed-synthetic',operationId,conversationId:c.conversation});
  await transport.record({conversationId:c.conversation,operationId,message,result});
  await expect(transport.record({conversationId:c.conversation,operationId:duplicateOperationId,message,result})).rejects.toMatchObject({status:409});
  await expect(transport.lookup({conversationId:c.conversation,operationId,intentHash:'0'.repeat(64)})).rejects.toMatchObject({status:409});
  token=c.otherToken;actor=c.other;sessionVersion=1;
  await expect(firstValueFrom(api.history(c.conversation))).rejects.toMatchObject({status:404});
  expect(await transport.lookup({conversationId:c.conversation,operationId,intentHash:hash!})).toBeNull();
  sessionVersion=2;expect(await preparation.send(c.conversation,message)).toBe('rejected');expect(dispatches).toBe(1);
  preparation.dispose();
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
