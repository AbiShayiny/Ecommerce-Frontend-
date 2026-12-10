import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ApiUrl } from './api-url';
import { BuyerBiddingApi } from './buyer-bidding-api';
import { BuyerLifecycleAdapter, BuyerLifecycleCoordinator } from '../../features/buyer/pages/bidding-settings/bidding-mutation-preparation';
import { CommittedOperationReceipt } from '../services/operation-recovery';

describe('synthetic coordinator and HTTP transport boundary',()=>{
  it('binds the coordinator operation ID and version to a request and does not replay an uncertain result',async()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(BuyerBiddingApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
    const id='9223372036854775807',row='AQIDBAUGBwg=',next='AQIDBAUGBwk=',operationId='11111111-1111-4111-8111-111111111111';
    const storage=new Map<string,string>(); let receipt:CommittedOperationReceipt<{requestId:string;rowVersion:string}>|null=null;
    const adapter:BuyerLifecycleAdapter={session:()=>({userId:'buyer',version:1,buyer:true}),
      readOwned:async()=>({id,buyerId:'buyer',sessionVersion:1,rowVersion:row,status:'Draft'}),
      dispatch:async(requestId,intent,operation)=>{
        if(intent.action!=='publish')throw new Error('unexpected action');
        await firstValueFrom(api.publish(requestId,intent.rowVersion,operation.operationId));
        throw new Error('synthetic lost response');
      },
      receipt:async()=>receipt,
      storage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>{storage.set(key,value);},removeItem:key=>{storage.delete(key);}},
      locks:{request:((_name:unknown,_options:unknown,callback:(lock:object|null)=>unknown)=>Promise.resolve(callback({}))) as LockManager['request']},operationId:()=>operationId};
    const coordinator=new BuyerLifecycleCoordinator(adapter),intent={action:'publish' as const,rowVersion:row};
    const first=coordinator.execute(id,intent);
    await vi.waitFor(()=>expect(storage.size).toBe(1));
    const req=http.expectOne(urls.resolve(`buyer/bidding/requests/v2/${id}/publish`));
    expect(req.request.body).toEqual({operationId,rowVersion:row});
    const pending=JSON.parse([...storage.values()][0]);
    req.flush({id,rowVersion:next});
    expect(await first).toBe('unresolved');
    receipt={...pending,actorId:'other',status:'committed',result:{requestId:id,rowVersion:next}};
    expect(await coordinator.execute(id,intent)).toBe('unresolved');
    receipt={...pending,status:'committed',result:{requestId:id,rowVersion:next}};
    expect(await coordinator.execute(id,intent)).toBe('confirmed');
    expect(storage.size).toBe(0);http.expectNone(urls.resolve(`buyer/bidding/requests/v2/${id}/publish`));http.verify();
  });
});
