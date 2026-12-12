import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { BiddingReceiptApi } from './bidding-receipt-api';
import { BuyerBiddingApi } from './buyer-bidding-api';
import { SaveSupplierBid, SupplierBiddingApi } from './supplier-bidding-api';
import { operationFingerprint, PendingOperation } from '../services/operation-recovery';
import { BuyerAwardCoordinator, BuyerLifecycleCoordinator, LifecycleIntent, PreparedAward } from '../../features/buyer/pages/bidding-settings/bidding-mutation-preparation';
import { OfferIntent, OfferMutationCoordinator } from '../../features/supplier/pages/bidding/offer-mutation-coordinator';

// Only launched by the isolated .NET fixture. Tokens and address are passed in the child environment.
declare const process: {env:Record<string,string|undefined>};
type Scenario = {requestId:string;rowVersion:string;itemId:string;operationId:string;bidId?:string;bidItemId?:string;items?:SaveSupplierBid['items'];reason?:string;extensionMinutes?:number;selection?:{requestItemId:string;bidId:string;bidItemId:string}[];paymentMethod?:1|2;prepared?:PreparedAward};
const config = JSON.parse(process.env['BIDLIFY_CROSS_LAYER'] ?? 'null') as null | {url:string;buyer:string;buyerToken:string;otherBuyerToken:string;supplier:string;supplierToken:string;otherSupplierToken:string;scenarios:Record<string,Scenario>};
const cases=['publish','cancel','extend','award','offer-submit','offer-revise','offer-withdraw'] as const;

describe.skipIf(!config)('isolated actual frontend to backend mutation and receipt recovery',()=>{
 it.each(cases)('%s sends the authenticated mutation and recovers its independent persisted intent',async action=>{
  const c=config!,s=c.scenarios[action],supplier=action.startsWith('offer-'),actor=supplier?c.supplier:c.buyer;
  let token=supplier?c.supplierToken:c.buyerToken, dispatches=0;
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(req,next)=>next(req.clone({setHeaders:{Authorization:`Bearer ${token}`}}))])),{provide:ApiUrl,useValue:{resolve:(path:string)=>`${c.url}/api/${path}`}}]});
  const receipt=TestBed.inject(BiddingReceiptApi),buyerApi=TestBed.inject(BuyerBiddingApi),supplierApi=TestBed.inject(SupplierBiddingApi);
  const id=s.requestId,row=s.rowVersion,paymentMethod=s.paymentMethod??1,selection=s.selection??[],prepared=s.prepared??null;
  const lifecycle:LifecycleIntent=action==='publish'?{action:'publish',rowVersion:row}:action==='extend'?{action:'extend',rowVersion:row,extensionMinutes:s.extensionMinutes!,reason:s.reason!}:{action:'cancel',rowVersion:row,reason:s.reason!};
  const items=s.items!;
  const offer:OfferIntent=action==='offer-submit'?{kind:'submit',requestId:id,input:{items,terms:null,revisionReason:null}}:action==='offer-revise'?{kind:'revise',requestId:id,bidId:s.bidId!,input:{items,terms:null,revisionReason:'Updated',rowVersion:row}}:{kind:'withdraw',requestId:id,bidId:s.bidId!,input:{rowVersion:row,reason:s.reason!}};
  const binding=action==='award'?{selection,paymentMethod}:supplier?offer:lifecycle;
  const marker:PendingOperation={actorId:actor,sessionVersion:1,targetId:id,action:action==='award'?'award':supplier?offer.kind:lifecycle.action,fingerprint:await operationFingerprint(binding),expectedVersion:action==='offer-submit'?null:row,operationId:s.operationId};
  const key=action==='award'?`bidlify-award-pending:${actor}:${id}`:supplier?`bidlify-offer-pending:${actor}:${id}`:`bidlify-lifecycle-pending:${actor}:${id}`;
  const storage=new Map<string,string>();
  const store={getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>{storage.set(k,v);},removeItem:(k:string)=>{storage.delete(k);}};
  const locks={request:((_n:unknown,_o:unknown,cb:(lock:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']};
  const lookup=()=>action==='award'?receipt.lookupAward(marker,prepared,selection,paymentMethod):supplier?receipt.lookupOffer(marker,offer):receipt.lookupLifecycle(marker,lifecycle);

  if(action==='publish') expect((await firstValueFrom(buyerApi.publish(id,row,s.operationId))).id).toBe(id);
  else if(action==='cancel') expect((await firstValueFrom(buyerApi.cancel(id,row,s.reason!,s.operationId))).id).toBe(id);
  else if(action==='extend') expect((await firstValueFrom(buyerApi.extend(id,row,s.extensionMinutes!,s.reason!,s.operationId))).biddingRequestId).toBe(id);
  else if(action==='award') { const result=await firstValueFrom(buyerApi.confirmAward(id,prepared!,s.operationId)); expect(result.biddingRequestId).toBe(id); expect(result.awardId).toMatch(/^[0-9a-f-]{36}$/i); }
  else if(action==='offer-submit') { const result=await firstValueFrom(supplierApi.submit(id,{items,terms:null,revisionReason:null},s.operationId)); expect(result.biddingRequestId).toBe(id); expect(result.status).toBe('Active'); }
  else if(action==='offer-revise') { const result=await firstValueFrom(supplierApi.revise(s.bidId!,{items,terms:null,revisionReason:'Updated',rowVersion:row},s.operationId)); expect(result.id).toBe(s.bidId); expect(result.biddingRequestId).toBe(id); expect(result.status).toBe('Active'); }
  else { const result=await firstValueFrom(supplierApi.withdraw(s.bidId!,{rowVersion:row,reason:s.reason!},s.operationId)); expect(result.id).toBe(s.bidId); expect(result.biddingRequestId).toBe(id); expect(result.status).toBe('Withdrawn'); }

  expect((await lookup())?.targetId).toBe(id);
  token=supplier?c.otherSupplierToken:c.otherBuyerToken; expect(await lookup()).toBeNull(); token=supplier?c.supplierToken:c.buyerToken;
  const missing={...marker,operationId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
  expect(await (action==='award'?receipt.lookupAward(missing,prepared,selection,paymentMethod):supplier?receipt.lookupOffer(missing,offer):receipt.lookupLifecycle(missing,lifecycle))).toBeNull();
  if(action==='award') { const changed={...prepared!,allocations:[{...prepared!.allocations[0],latestRevisionNumber:prepared!.allocations[0].latestRevisionNumber+1}]}; await expect(receipt.lookupAward(marker,changed,selection,paymentMethod)).rejects.toMatchObject({status:409}); }
  else if(supplier) { const changed:OfferIntent=offer.kind==='withdraw'?{...offer,input:{...offer.input,reason:'different'}}:{...offer,input:{...offer.input,terms:'different'}}; await expect(receipt.lookupOffer({...marker,fingerprint:await operationFingerprint(changed)},changed)).rejects.toMatchObject({status:409}); }
  else { const changed:LifecycleIntent=lifecycle.action==='publish'?{...lifecycle,rowVersion:'AAAAAAAAAAA='}:{...lifecycle,reason:'different'}; await expect(receipt.lookupLifecycle({...marker,expectedVersion:changed.rowVersion,fingerprint:await operationFingerprint(changed)},changed)).rejects.toMatchObject({status:409}); }

  storage.set(key,JSON.stringify(action==='award'?{...marker,preparedAward:prepared}:marker));
  const never=async()=>{dispatches++;throw new Error('mutation dispatch forbidden');};
  if(action==='award') { const coord=new BuyerAwardCoordinator({session:()=>({userId:actor,version:1,buyer:true}),readOwnedEligibility:never,dispatch:never,receipt:(_o,m,p)=>receipt.lookupAward(m,p,selection,paymentMethod),storage:store,locks,operationId:()=>marker.operationId}); expect(await coord.execute(id,selection,paymentMethod)).toBe('confirmed'); }
  else if(supplier) { const coord=new OfferMutationCoordinator({session:()=>({userId:actor,version:1,approved:true}),readOwned:never,dispatch:never,receipt:(_o,m,i)=>receipt.lookupOffer(m,i),storage:store,locks,operationId:()=>marker.operationId}); expect(await coord.execute(offer)).toBe('committed'); }
  else { const coord=new BuyerLifecycleCoordinator({session:()=>({userId:actor,version:1,buyer:true}),readOwned:never,dispatch:never,receipt:(_o,m,i)=>receipt.lookupLifecycle(m,i),storage:store,locks,operationId:()=>marker.operationId}); expect(await coord.execute(id,lifecycle)).toBe('confirmed'); }
  expect(storage.size).toBe(0); expect(dispatches).toBe(0);
 });
 it('retains pending markers on stale session and incomplete legacy award evidence',async()=>{
  const c=config!,scenario=c.scenarios['publish'],actor=c.buyer,id=scenario.requestId,row=scenario.rowVersion,intent={action:'publish' as const,rowVersion:row};
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(req,next)=>next(req.clone({setHeaders:{Authorization:`Bearer ${c.buyerToken}`}}))])),{provide:ApiUrl,useValue:{resolve:(path:string)=>`${c.url}/api/${path}`}}]});
  const api=TestBed.inject(BiddingReceiptApi),values=new Map<string,string>(); let session={userId:actor,version:1,buyer:true}; let dispatches=0;
  const store={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);}};
  const locks={request:((_n:unknown,_o:unknown,cb:(lock:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']};
  const marker:PendingOperation={actorId:actor,sessionVersion:1,targetId:id,action:'publish',fingerprint:await operationFingerprint(intent),expectedVersion:row,operationId:scenario.operationId};
  const key=`bidlify-lifecycle-pending:${actor}:${id}`;store.setItem(key,JSON.stringify(marker));
  let release!:()=>void;const held=new Promise<void>(r=>release=r);let arrived!:()=>void;const reached=new Promise<void>(r=>arrived=r);const never=async()=>{dispatches++;throw new Error('dispatch forbidden');};
  const coordinator=new BuyerLifecycleCoordinator({session:()=>session,readOwned:never,dispatch:never,storage:store,locks,operationId:()=>marker.operationId,receipt:async(_o,m,i)=>{const result=await api.lookupLifecycle(m,i);arrived();await held;return result;}});
  const pending=coordinator.execute(id,intent);await reached;session={...session,version:2};release();expect(await pending).toBe('session-changed');expect(store.getItem(key)).not.toBeNull();expect(dispatches).toBe(0);
  const awardScenario=c.scenarios['award'],awardSelection=awardScenario.selection!,awardPaymentMethod=awardScenario.paymentMethod??1,awardPrepared=awardScenario.prepared!;
  const award:PendingOperation={...marker,targetId:awardScenario.requestId,expectedVersion:awardPrepared.requestRowVersion,action:'award',fingerprint:await operationFingerprint({selection:awardSelection,paymentMethod:awardPaymentMethod}),operationId:awardScenario.operationId};
  const awardKey=`bidlify-award-pending:${actor}:${awardScenario.requestId}`;store.setItem(awardKey,JSON.stringify(award));session={...session,version:1};
  const awardCoordinator=new BuyerAwardCoordinator({session:()=>session,readOwnedEligibility:never,dispatch:never,storage:store,locks,operationId:()=>award.operationId,receipt:(_o,m,p)=>api.lookupAward(m,p,awardSelection,awardPaymentMethod)});
  expect(await awardCoordinator.execute(awardScenario.requestId,awardSelection,awardPaymentMethod)).toBe('unresolved');expect(store.getItem(awardKey)).not.toBeNull();expect(dispatches).toBe(0);
 });
});
