import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { BiddingReceiptApi } from './bidding-receipt-api';
import { operationFingerprint, PendingOperation } from '../services/operation-recovery';
import { BuyerAwardCoordinator, BuyerLifecycleCoordinator, LifecycleIntent, PreparedAward } from '../../features/buyer/pages/bidding-settings/bidding-mutation-preparation';
import { OfferIntent, OfferMutationCoordinator } from '../../features/supplier/pages/bidding/offer-mutation-coordinator';

// Only launched by the isolated .NET fixture. Tokens and address are passed in the child environment.
declare const process: {env:Record<string,string|undefined>};
const config = JSON.parse(process.env['BIDLIFY_CROSS_LAYER'] ?? 'null') as null | {url:string;operations:Record<string,string>;buyer:string;buyerToken:string;otherBuyerToken:string;supplier:string;supplierToken:string;otherSupplierToken:string};
const id='9223372036854775807', bidId='9223372036854775806', row='AQIDBAUGBwg=';
const items=[{biddingRequestItemId:id,productId:8,quantity:1,unitPrice:1e-7,warrantyMonths:12,deliveryDays:3,specifications:null,terms:null}];
const selection=[{requestItemId:id,bidId,bidItemId:id}],paymentMethod=1 as const;
const prepared:PreparedAward={requestId:id,requestRowVersion:row,paymentMethod,allocations:[{biddingRequestItemId:id,supplierBidId:bidId,supplierBidItemId:id,latestRevisionNumber:2,quotationRowVersion:row}]};
const cases=['publish','cancel','extend','award','offer-submit','offer-revise','offer-withdraw'] as const;

describe.skipIf(!config)('isolated actual frontend to backend receipt recovery',()=>{
 it.each(cases)('%s recovers only its independent persisted intent',async action=>{
  const c=config!,supplier=action.startsWith('offer-'),actor=supplier?c.supplier:c.buyer;
  let token=supplier?c.supplierToken:c.buyerToken, dispatches=0;
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(req,next)=>next(req.clone({setHeaders:{Authorization:`Bearer ${token}`}}))])),
   {provide:ApiUrl,useValue:{resolve:(path:string)=>`${c.url}/api/${path}`}}]});
  const api=TestBed.inject(BiddingReceiptApi);
  const lifecycle:LifecycleIntent=action==='publish'?{action:'publish',rowVersion:row}:action==='extend'?{action:'extend',rowVersion:row,extensionMinutes:15,reason:'  Synthetic é  '}:{action:'cancel',rowVersion:row,reason:'  Synthetic é  '};
  const offer:OfferIntent=action==='offer-submit'?{kind:'submit',requestId:id,input:{items,terms:null,revisionReason:null}}:
   action==='offer-revise'?{kind:'revise',requestId:id,bidId,input:{items,terms:null,revisionReason:'Updated',rowVersion:row}}:
   {kind:'withdraw',requestId:id,bidId,input:{rowVersion:row,reason:'  Synthetic é  '}};
  const binding=action==='award'?{selection,paymentMethod}:supplier?offer:lifecycle;
  const marker:PendingOperation={actorId:actor,sessionVersion:1,targetId:id,action:action==='award'?'award':supplier?offer.kind:lifecycle.action,
   fingerprint:await operationFingerprint(binding),expectedVersion:action==='offer-submit'?null:row,operationId:c.operations[action]};
  const key=action==='award'?`bidlify-award-pending:${actor}:${id}`:supplier?`bidlify-offer-pending:${actor}:${id}`:`bidlify-lifecycle-pending:${actor}:${id}`;
  const storage=new Map<string,string>();
  const store={getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>{storage.set(k,v);},removeItem:(k:string)=>{storage.delete(k);}};
  const locks={request:((_n:unknown,_o:unknown,cb:(lock:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']};
  const put=()=>store.setItem(key,JSON.stringify(action==='award'?{...marker,preparedAward:prepared}:marker));
  const lookup=()=>action==='award'?api.lookupAward(marker,prepared,selection,paymentMethod):supplier?api.lookupOffer(marker,offer):api.lookupLifecycle(marker,lifecycle);
  expect((await lookup())?.targetId).toBe(id);
  token=supplier?c.otherSupplierToken:c.otherBuyerToken; expect(await lookup()).toBeNull();
  token=supplier?c.supplierToken:c.buyerToken;
  const missing={...marker,operationId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
  expect(await (action==='award'?api.lookupAward(missing,prepared,selection,paymentMethod):supplier?api.lookupOffer(missing,offer):api.lookupLifecycle(missing,lifecycle))).toBeNull();
  // The operation is unchanged, but a second valid input creates an independently different hash.
  if(action==='award') {
   const changed={...prepared,allocations:[{...prepared.allocations[0],latestRevisionNumber:3}]};
   await expect(api.lookupAward(marker,changed,selection,paymentMethod)).rejects.toMatchObject({status:409});
  } else if(supplier) {
   const changed:OfferIntent=offer.kind==='withdraw'?{...offer,input:{...offer.input,reason:'different'}}:{...offer,input:{...offer.input,terms:'different'}};
   await expect(api.lookupOffer({...marker,fingerprint:await operationFingerprint(changed)},changed)).rejects.toMatchObject({status:409});
  } else {
   const changed:LifecycleIntent=lifecycle.action==='publish'?{...lifecycle,rowVersion:'AAAAAAAAAAA='}:{...lifecycle,reason:'different'};
   await expect(api.lookupLifecycle({...marker,expectedVersion:changed.rowVersion,fingerprint:await operationFingerprint(changed)},changed)).rejects.toMatchObject({status:409});
  }
  put();
  const never=async()=>{dispatches++;throw new Error('mutation dispatch forbidden');};
  if(action==='award') {
   const coord=new BuyerAwardCoordinator({session:()=>({userId:actor,version:1,buyer:true}),readOwnedEligibility:never,dispatch:never,receipt:(_o,m,p)=>api.lookupAward(m,p,selection,paymentMethod),storage:store,locks,operationId:()=>marker.operationId});
   expect(await coord.execute(id,selection,paymentMethod)).toBe('confirmed');
  } else if(supplier) {
   const coord=new OfferMutationCoordinator({session:()=>({userId:actor,version:1,approved:true}),readOwned:never,dispatch:never,receipt:(_o,m,i)=>api.lookupOffer(m,i),storage:store,locks,operationId:()=>marker.operationId});
   expect(await coord.execute(offer)).toBe('committed');
  } else {
   const coord=new BuyerLifecycleCoordinator({session:()=>({userId:actor,version:1,buyer:true}),readOwned:never,dispatch:never,receipt:(_o,m,i)=>api.lookupLifecycle(m,i),storage:store,locks,operationId:()=>marker.operationId});
   expect(await coord.execute(id,lifecycle)).toBe('confirmed');
  }
  expect(storage.size).toBe(0); expect(dispatches).toBe(0);
 });
 it('retains pending markers on stale session and incomplete legacy award evidence',async()=>{
  const c=config!, actor=c.buyer, intent={action:'publish' as const,rowVersion:row};
  TestBed.configureTestingModule({providers:[provideHttpClient(withFetch(),withInterceptors([(req,next)=>next(req.clone({setHeaders:{Authorization:`Bearer ${c.buyerToken}`}}))])),
   {provide:ApiUrl,useValue:{resolve:(path:string)=>`${c.url}/api/${path}`}}]});
  const api=TestBed.inject(BiddingReceiptApi), values=new Map<string,string>(); let session={userId:actor,version:1,buyer:true}; let dispatches=0;
  const store={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);}};
  const locks={request:((_n:unknown,_o:unknown,cb:(lock:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']};
  const marker:PendingOperation={actorId:actor,sessionVersion:1,targetId:id,action:'publish',fingerprint:await operationFingerprint(intent),expectedVersion:row,operationId:c.operations['publish']};
  const key=`bidlify-lifecycle-pending:${actor}:${id}`;store.setItem(key,JSON.stringify(marker));
  let release!:()=>void;const held=new Promise<void>(r=>release=r);let arrived!:()=>void;const reached=new Promise<void>(r=>arrived=r);
  const never=async()=>{dispatches++;throw new Error('dispatch forbidden');};
  const coordinator=new BuyerLifecycleCoordinator({session:()=>session,readOwned:never,dispatch:never,storage:store,locks,operationId:()=>marker.operationId,
   receipt:async(_o,m,i)=>{const result=await api.lookupLifecycle(m,i);arrived();await held;return result;}});
  const pending=coordinator.execute(id,intent);await reached;session={...session,version:2};release();
  expect(await pending).toBe('session-changed');expect(store.getItem(key)).not.toBeNull();expect(dispatches).toBe(0);
  const award:PendingOperation={...marker,action:'award',fingerprint:await operationFingerprint({selection,paymentMethod}),operationId:c.operations['award']};
  const awardKey=`bidlify-award-pending:${actor}:${id}`;store.setItem(awardKey,JSON.stringify(award));session={...session,version:1};
  const awardCoordinator=new BuyerAwardCoordinator({session:()=>session,readOwnedEligibility:never,dispatch:never,storage:store,locks,operationId:()=>award.operationId,
   receipt:(_o,m,p)=>api.lookupAward(m,p,selection,paymentMethod)});
  expect(await awardCoordinator.execute(id,selection,paymentMethod)).toBe('unresolved');expect(store.getItem(awardKey)).not.toBeNull();expect(dispatches).toBe(0);
 });
});
