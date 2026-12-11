// Test-only browser entry. It is never imported by the application.
import '@angular/compiler';
import { createEnvironmentInjector, provideZonelessChangeDetection, runInInjectionContext, ɵINJECTOR_SCOPE } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApiUrl } from '../src/app/core/api/api-url';
import { BiddingReceiptApi } from '../src/app/core/api/bidding-receipt-api';
import { operationFingerprint, PendingOperation } from '../src/app/core/services/operation-recovery';
import { BuyerAwardCoordinator, BuyerLifecycleCoordinator } from '../src/app/features/buyer/pages/bidding-settings/bidding-mutation-preparation';

const id='9223372036854775807',row='AQIDBAUGBwg=',intent={action:'publish' as const,rowVersion:row};
let config:any, token='', session:any, api:BiddingReceiptApi, calls=0, release:(()=>void)|null=null, arrived:(()=>void)|null=null;
const locks={request:((_n:unknown,_o:unknown,cb:(lock:object)=>unknown)=>Promise.resolve(cb({}))) as LockManager['request']};
const never=async()=>{calls++;throw new Error('Mutation dispatch forbidden');};
const key=()=>`bidlify-lifecycle-pending:${config.buyer}:${id}`;
const getMarker=async():Promise<PendingOperation>=>({actorId:config.buyer,sessionVersion:1,targetId:id,action:'publish',fingerprint:await operationFingerprint(intent),expectedVersion:row,operationId:config.operations.publish});
const adapter=()=>({session:()=>session,readOwned:never,dispatch:never,storage:localStorage,locks,operationId:()=>config.operations.publish,
 receipt:async(_o:string,m:PendingOperation,i:typeof intent)=>api.lookupLifecycle(m,i)});
const expose={
 configure(c:any){config=c;token=c.buyerToken;session={userId:c.buyer,version:1,buyer:true};
  const injector=createEnvironmentInjector([provideHttpClient(withFetch(),withInterceptors([(r,n)=>n(r.clone({setHeaders:{Authorization:`Bearer ${token}`}}))])),
   provideZonelessChangeDetection(), {provide:ɵINJECTOR_SCOPE,useValue:'root'},
   {provide:ApiUrl,useValue:{resolve:(p:string)=>`${location.origin}/api/${p}`}}],null!);
  api=runInInjectionContext(injector,()=>new BiddingReceiptApi());},
 async seed(){localStorage.setItem(key(),JSON.stringify(await getMarker()));},
 async recover(){return new BuyerLifecycleCoordinator(adapter()).execute(id,intent);},
 present(){return localStorage.getItem(key())!==null;},
 useForeign(){token=config.otherBuyerToken;},
 useOwner(){token=config.buyerToken;},
 async foreign(){return (await api.lookupLifecycle(await getMarker(),intent))===null;},
 async conflict(){const changed={action:'cancel' as const,rowVersion:row,reason:'different'};const marker={...await getMarker(),action:'cancel',fingerprint:await operationFingerprint(changed)};
  try {await api.lookupLifecycle(marker,changed);return false;}catch(e:any){return e.status===409;}},
 async stale(switchAccount=false){await this.seed();let signal!:()=>void;const reached=new Promise<void>(r=>signal=r);const held=new Promise<void>(r=>release=r);arrived=signal;
  const base=adapter();const coordinator=new BuyerLifecycleCoordinator({...base,receipt:async(_o,m,i)=>{const result=await api.lookupLifecycle(m,i);arrived?.();await held;return result;}});
  const pending=coordinator.execute(id,intent);await reached;session={...session,userId:switchAccount?'other-account':config.buyer,version:2};release?.();const result=await pending;session={...session,userId:config.buyer,version:1};return result==='session-changed'&&this.present();},
 async legacy(){const selection=[{requestItemId:id,bidId:'9223372036854775806',bidItemId:id}],paymentMethod=1 as const;
  const marker={...await getMarker(),action:'award',fingerprint:await operationFingerprint({selection,paymentMethod}),operationId:config.operations.award};
  const awardKey=`bidlify-award-pending:${config.buyer}:${id}`;localStorage.setItem(awardKey,JSON.stringify(marker));
  const coord=new BuyerAwardCoordinator({session:()=>session,readOwnedEligibility:never,dispatch:never,storage:localStorage,locks,operationId:()=>marker.operationId,receipt:(_o,m,p)=>api.lookupAward(m,p,selection,paymentMethod)});
  return await coord.execute(id,selection,paymentMethod)==='unresolved'&&localStorage.getItem(awardKey)!==null;},
 calls(){return calls;}
};
(globalThis as any).bidlifyAcceptance=expose;
