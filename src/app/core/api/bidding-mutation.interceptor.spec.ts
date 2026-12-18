import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ApiUrl } from './api-url';
import { biddingMutationInterceptor } from './bidding-mutation.interceptor';
import { AuthService } from '../services/auth.service';
import { BiddingMutationCoordinator } from '../services/bidding-mutation-coordinator';

const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const claim={key:'key',trackingId:'tracking',fence:1};
function setup(role:'Buyer'|'Supplier',claimFn=vi.fn().mockResolvedValue(claim)) {
  const service={claim:claimFn,release:vi.fn().mockResolvedValue(true),uncertain:vi.fn().mockResolvedValue(true),heartbeat:vi.fn().mockResolvedValue(true),completeConversion:vi.fn().mockResolvedValue(true)};
  const auth={session:()=>({status:'authenticated',userId:'user',role,expiresAt:Date.now()+60000}),sessionVersion:()=>1};
  TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([biddingMutationInterceptor])),provideHttpClientTesting(),{provide:AuthService,useValue:auth},{provide:BiddingMutationCoordinator,useValue:service}]});
  return {http:TestBed.inject(HttpClient),testing:TestBed.inject(HttpTestingController),urls:TestBed.inject(ApiUrl),service};
}
describe('production bidding mutation interceptor',()=>{
  it('sends the persisted claim ID as the create-request idempotency key',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests');let done=false;
    http.post(url,{title:'draft'}).subscribe(()=>done=true);await tick();
    const post=testing.expectOne(url);expect(post.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);post.flush({id:42,rowVersion:'v1'});await tick();
    testing.expectOne(urls.resolve('buyer/bidding/requests/42')).flush({id:42,rowVersion:'v1'});await tick();expect(service.release).toHaveBeenCalledWith(claim);expect(done).toBe(true);testing.verify();
  });
  it('sends the same persisted claim ID on Buyer request updates and retains it after an uncertain response',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/42');let failed=false;
    http.put(url,{rowVersion:'old'}).subscribe({error:()=>failed=true});await tick();const put=testing.expectOne(url);expect(put.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);put.flush({}, {status:503,statusText:'Unavailable'});await tick();
    expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.release).not.toHaveBeenCalled();expect(failed).toBe(true);testing.verify();
  });
  it('commits a claim before publish and releases only after the returned version is read',async()=>{
    let resolveClaim!:(value:unknown)=>void;const pending=new Promise(resolve=>resolveClaim=resolve);
    const {http,testing,urls,service}=setup('Buyer',vi.fn().mockReturnValue(pending));let done=false;
    const url=urls.resolve('buyer/bidding/requests/3/publish');http.post(url,{rowVersion:'old'}).subscribe(()=>done=true);
    await tick();testing.expectNone(url);resolveClaim(claim);await tick();
    const mutation=testing.expectOne(url);expect(mutation.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);expect(service.claim).toHaveBeenCalledWith('user','buyer','request','3','publish');mutation.flush({id:3,rowVersion:'new'});await tick();
    expect(service.release).not.toHaveBeenCalled();testing.expectOne(urls.resolve('buyer/bidding/requests/3')).flush({id:3,rowVersion:'new'});await tick();expect(service.release).toHaveBeenCalledWith(claim);expect(done).toBe(true);testing.verify();
  });
  it('retains the same Publish idempotency key when the response is uncertain',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/3/publish');http.post(url,{rowVersion:'old'}).subscribe({error:()=>{}});await tick();const publish=testing.expectOne(url);expect(publish.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);publish.flush({}, {status:503,statusText:'Unavailable'});await tick();expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.release).not.toHaveBeenCalled();testing.verify();
  });
  it('retains the same Cancel idempotency key when the response is uncertain',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/9/cancel');http.post(url,{rowVersion:'old',reason:'no longer needed'}).subscribe({error:()=>{}});await tick();const cancel=testing.expectOne(url);expect(cancel.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);cancel.flush({}, {status:503,statusText:'Unavailable'});await tick();expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.release).not.toHaveBeenCalled();testing.verify();
  });
  it('retains the same Extend idempotency key when the response is uncertain',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/10/extend');http.post(url,{extensionMinutes:30,rowVersion:'old'}).subscribe({error:()=>{}});await tick();const extend=testing.expectOne(url);expect(extend.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);extend.flush({}, {status:503,statusText:'Unavailable'});await tick();expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.release).not.toHaveBeenCalled();testing.verify();
  });
  it('uses the persisted award claim ID as Idempotency-Key and retains it on an uncertain response',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/10/award');http.post(url,{items:[]}).subscribe({error:()=>{}});await tick();const award=testing.expectOne(url);expect(award.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);award.flush({}, {status:503,statusText:'Unavailable'});await tick();expect(service.claim).toHaveBeenCalledWith('user','buyer','award','10','award');expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.release).not.toHaveBeenCalled();testing.verify();
  });
  it('keeps an uncertain supplier submission locked after a server failure',async()=>{
    const {http,testing,urls,service}=setup('Supplier');const url=urls.resolve('supplier/bidding/opportunities/3/offers');let failed=false;
    http.post(url,{items:[]}).subscribe({error:()=>failed=true});await tick();const submission=testing.expectOne(url);expect(submission.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);submission.flush({}, {status:503,statusText:'Unavailable'});await tick();
    expect(service.claim).toHaveBeenCalledWith('user','supplier','opportunity','3','submit');expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.release).not.toHaveBeenCalled();expect(failed).toBe(true);testing.verify();
  });
  it('does not send a mutation when persistent claiming fails',async()=>{
    const {http,testing,urls}=setup('Buyer',vi.fn().mockRejectedValue(new Error('storage unavailable')));const url=urls.resolve('buyer/bidding/requests');let status=0;
    http.post(url,{}).subscribe({error:e=>status=e.status});await tick();testing.expectNone(url);expect(status).toBe(423);testing.verify();
  });
  it('releases a definitively rejected supplier revision',async()=>{
    const {http,testing,urls,service}=setup('Supplier');const url=urls.resolve('supplier/bidding/offers/7');let status=0;
    http.put(url,{rowVersion:'old'}).subscribe({error:e=>status=e.status});await tick();testing.expectOne(url).flush({}, {status:400,statusText:'Bad Request'});await tick();
    expect(service.claim).toHaveBeenCalledWith('user','supplier','offer','7','revise');expect(service.release).toHaveBeenCalledWith(claim);expect(status).toBe(400);testing.verify();
  });
  it('retains a successful award if the authoritative refresh fails',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/3/award');let done=false;
    http.post(url,{}).subscribe(()=>done=true);await tick();testing.expectOne(url).flush({id:9,awardRowVersion:'version'});await tick();
    testing.expectOne(url).flush({}, {status:503,statusText:'Unavailable'});await tick();expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.release).not.toHaveBeenCalled();expect(done).toBe(true);testing.verify();
  });
  it('persists confirmed conversion order IDs and releases the matching claim',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/3/award/order');let done=false;
    http.post(url,{paymentMethod:2}).subscribe(()=>done=true);await tick();const orders=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
    const mutation=testing.expectOne(url);expect(mutation.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);mutation.flush({biddingRequestId:3,awardId:9,status:'Converted',orders:orders.map(orderId=>({orderId}))});await tick();
    expect(service.completeConversion).toHaveBeenCalledWith(claim,orders);expect(service.uncertain).not.toHaveBeenCalled();expect(done).toBe(true);testing.verify();
  });
  it('retains a conversion claim when the response is lost',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/3/award/order');http.post(url,{}).subscribe({error:()=>{}});await tick();
    testing.expectOne(url).flush({}, {status:503,statusText:'Unavailable'});await tick();expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.completeConversion).not.toHaveBeenCalled();testing.verify();
  });
  it('releases a matching delete claim only on a confirmed 204 response',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/3');http.delete(url).subscribe();await tick();testing.expectOne(url).flush(null,{status:204,statusText:'No Content'});await tick();expect(service.release).toHaveBeenCalledWith(claim);expect(service.uncertain).not.toHaveBeenCalled();testing.verify();
  });
  it('retains an uncertain delete claim after a server failure',async()=>{
    const {http,testing,urls,service}=setup('Buyer');const url=urls.resolve('buyer/bidding/requests/3');http.delete(url).subscribe({error:()=>{}});await tick();const deletion=testing.expectOne(url);expect(deletion.request.headers.get('Idempotency-Key')).toBe(claim.trackingId);deletion.flush({}, {status:503,statusText:'Unavailable'});await tick();expect(service.uncertain).toHaveBeenCalledWith(claim);expect(service.release).not.toHaveBeenCalled();testing.verify();
  });
});
