import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ApiUrl } from '../../../core/api/api-url';
import { AuthService } from '../../../core/services/auth.service';
import { BiddingMutationCoordinator } from '../../../core/services/bidding-mutation-coordinator';
import { BiddingRecoveryComponent } from './bidding-recovery';

const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
describe('bidding recovery state',()=>{
  it('restores unresolved records and checks the real resource without unlocking',async()=>{
    const changes=new Subject<void>(),record={key:'key',userScope:'hash',feature:'buyer',resourceType:'request',resourceId:'3',mutationType:'legacy',state:'reconciliation-required',createdAt:Date.now()};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([])};const session=signal({status:'authenticated',role:'Buyer',userId:'user'});
    TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('reconciliation-required');expect(fixture.nativeElement.textContent).toContain('Do not repeat');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/requests/3')).flush({status:'Open'});await tick();fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('block remains');expect(coordinator.pending).toHaveBeenCalledWith('user','buyer');http.verify();fixture.destroy();
  });
  it('refreshes from authoritative storage after a notification and hides data on logout',async()=>{
    const changes=new Subject<void>(),coordinator={changes,pending:vi.fn().mockResolvedValue([]),confirmedConversions:vi.fn().mockResolvedValue([])},session=signal<any>({status:'authenticated',role:'Supplier',userId:'supplier'});
    TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent);fixture.componentRef.setInput('feature','supplier');fixture.detectChanges();await tick();changes.next();await tick();expect(coordinator.pending).toHaveBeenCalledTimes(2);
    session.set({status:'unauthenticated'});fixture.detectChanges();await tick();expect(fixture.componentInstance.records()).toEqual([]);fixture.destroy();
  });
  it('restores every confirmed order after refresh and reloads them after a cross-tab notification',async()=>{
    const changes=new Subject<void>(),saved={key:'conversion-7-fence-1',requestId:'7',orderIds:['10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002'],confirmedAt:Date.now()};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([]),confirmedConversions:vi.fn().mockResolvedValue([saved])};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer-a'});
    TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('a[href^="/orders/"]').length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain(saved.orderIds[0]);expect(fixture.nativeElement.textContent).toContain(saved.orderIds[1]);
    changes.next();await tick();fixture.detectChanges();expect(coordinator.confirmedConversions).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });
  it('does not show a prior buyer’s conversion when the authenticated account changes',async()=>{
    const changes=new Subject<void>(),session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer-a'});
    let resolveOld!:(value:unknown[])=>void;
    const coordinator={changes,pending:vi.fn().mockResolvedValue([]),confirmedConversions:vi.fn().mockImplementation((id:string)=>id==='buyer-a'?new Promise(resolve=>resolveOld=resolve):Promise.resolve([]))};
    let version=1;TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>version}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();
    session.set({status:'authenticated',role:'Buyer',userId:'buyer-b'});version++;fixture.detectChanges();await tick();
    resolveOld([{key:'old',requestId:'7',orderIds:['10000000-0000-4000-8000-000000000001'],confirmedAt:Date.now()}]);await tick();fixture.detectChanges();
    expect(fixture.componentInstance.conversions()).toEqual([]);fixture.destroy();
  });
  it('queries the authenticated Backend receipt and releases only the matching conversion fence',async()=>{
    const changes=new Subject<void>(),record={key:'key',trackingId:'same-logical-operation',fence:4,userScope:'scope',feature:'buyer' as const,resourceType:'conversion',resourceId:'7',mutationType:'conversion',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const orderId='30000000-0000-4000-8000-000000000003',coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),completeConversion:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer'});
    TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();const req=http.expectOne(urls.resolve('buyer/bidding/operations/same-logical-operation'));req.flush({state:'completed',result:{biddingRequestId:7,orders:[{orderId}]}});await tick();fixture.detectChanges();
    expect(coordinator.completeConversion).toHaveBeenCalledWith(record,[orderId]);expect(fixture.nativeElement.textContent).toContain('confirmed conversion');http.verify();fixture.destroy();
  });
  it('keeps an unknown create result blocked and releases only the persisted matching claim when confirmed',async()=>{
    const changes=new Subject<void>(),record={key:'buyer-scope',trackingId:'same-create-key',fence:9,userScope:'scope',feature:'buyer' as const,resourceType:'creation',resourceId:'new',mutationType:'create',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),release:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer'});
    TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/requests/same-create-key')).flush({state:'unknown'});await tick();fixture.detectChanges();expect(coordinator.release).not.toHaveBeenCalled();expect(fixture.nativeElement.textContent).toContain('block remains');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/requests/same-create-key')).flush({state:'completed',operationType:'request-create',resourceId:42,result:{outcome:'Success',request:{id:42}}});await tick();fixture.detectChanges();expect(coordinator.release).toHaveBeenCalledWith(record);expect(fixture.nativeElement.textContent).toContain('Confirmed request 42');http.verify();fixture.destroy();
  });
  it('recovers an update from the operation receipt and releases its exact fence',async()=>{
    const changes=new Subject<void>(),record={key:'buyer-scope',trackingId:'same-update-key',fence:10,userScope:'scope',feature:'buyer' as const,resourceType:'request',resourceId:'7',mutationType:'edit',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),release:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer'});TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/requests/same-update-key')).flush({state:'completed',operationType:'request-update',resourceId:7,result:{request:{id:7}}});await tick();fixture.detectChanges();expect(coordinator.release).toHaveBeenCalledWith(record);expect(fixture.nativeElement.textContent).toContain('Confirmed update to request 7');http.verify();fixture.destroy();
  });
  it('recovers a confirmed deletion tombstone and releases only its exact fenced claim',async()=>{
    const changes=new Subject<void>(),record={key:'buyer-scope',trackingId:'same-delete-key',fence:11,userScope:'scope',feature:'buyer' as const,resourceType:'request',resourceId:'7',mutationType:'delete',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),release:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer'});TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/requests/same-delete-key')).flush({state:'completed',operationType:'request-delete',resourceId:7,httpStatusCode:204});await tick();fixture.detectChanges();expect(coordinator.release).toHaveBeenCalledWith(record);expect(fixture.nativeElement.textContent).toContain('Confirmed deletion of request 7');http.verify();fixture.destroy();
  });
  it('recovers a confirmed Publish result and releases only its matching fence',async()=>{
    const changes=new Subject<void>(),record={key:'buyer-scope',trackingId:'same-publish-key',fence:12,userScope:'scope',feature:'buyer' as const,resourceType:'request',resourceId:'8',mutationType:'publish',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),release:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer'});TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/requests/same-publish-key')).flush({state:'completed',operationType:'request-publish',resourceId:8,httpStatusCode:200,result:{request:{id:8,status:'Open'}}});await tick();fixture.detectChanges();expect(coordinator.release).toHaveBeenCalledWith(record);expect(fixture.nativeElement.textContent).toContain('Confirmed publication of request 8');http.verify();fixture.destroy();
  });
  it('recovers a confirmed Cancel result and releases only its matching fence',async()=>{
    const changes=new Subject<void>(),record={key:'buyer-scope',trackingId:'same-cancel-key',fence:13,userScope:'scope',feature:'buyer' as const,resourceType:'request',resourceId:'9',mutationType:'cancel',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),release:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer'});TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/requests/same-cancel-key')).flush({state:'completed',operationType:'request-cancel',resourceId:9,httpStatusCode:200,result:{request:{id:9,status:'Cancelled'}}});await tick();fixture.detectChanges();expect(coordinator.release).toHaveBeenCalledWith(record);expect(fixture.nativeElement.textContent).toContain('Confirmed cancellation of request 9');http.verify();fixture.destroy();
  });
  it('restores Backend-confirmed extension details and releases only the matching fence',async()=>{
    const changes=new Subject<void>(),record={key:'buyer-scope',trackingId:'same-extend-key',fence:14,userScope:'scope',feature:'buyer' as const,resourceType:'request',resourceId:'10',mutationType:'extend',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),release:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer'});TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/requests/same-extend-key')).flush({state:'completed',operationType:'request-extend',resourceId:10,httpStatusCode:200,result:{extension:{biddingRequestId:10,extensionNumber:2,newEndAtUtc:'2026-12-20T00:00:00Z'}}});await tick();fixture.detectChanges();expect(coordinator.release).toHaveBeenCalledWith(record);expect(fixture.nativeElement.textContent).toContain('extension 2');expect(fixture.nativeElement.textContent).toContain('2026-12-20T00:00:00Z');http.verify();fixture.destroy();
  });
  it('recovers only the matching confirmed award operation and fenced claim',async()=>{
    const changes=new Subject<void>(),record={key:'buyer-scope',trackingId:'same-award-key',fence:15,userScope:'scope',feature:'buyer' as const,resourceType:'award',resourceId:'10',mutationType:'award',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),release:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Buyer',userId:'buyer'});TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','buyer');fixture.detectChanges();await tick();fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/awards/same-award-key')).flush({state:'unknown'});await tick();expect(coordinator.release).not.toHaveBeenCalled();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('buyer/bidding/operations/awards/same-award-key')).flush({state:'completed',operationType:'request-award',requestId:10,awardId:20,httpStatusCode:201,result:{id:20,biddingRequestId:10,status:'Finalized'}});await tick();fixture.detectChanges();expect(coordinator.release).toHaveBeenCalledWith(record);expect(fixture.nativeElement.textContent).toContain('Confirmed award 20');http.verify();fixture.destroy();
  });
  it('keeps an uncertain Supplier submission blocked until its Supplier-owned receipt is confirmed',async()=>{
    const changes=new Subject<void>(),record={key:'supplier-scope',trackingId:'same-submit-key',fence:6,userScope:'scope',feature:'supplier' as const,resourceType:'opportunity',resourceId:'3',mutationType:'submit',createdAt:1,heartbeatAt:1,state:'reconciliation-required' as const};
    const coordinator={changes,pending:vi.fn().mockResolvedValue([record]),confirmedConversions:vi.fn().mockResolvedValue([]),release:vi.fn().mockResolvedValue(true)};
    const session=signal<any>({status:'authenticated',role:'Supplier',userId:'supplier'});TestBed.configureTestingModule({imports:[BiddingRecoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>2}},{provide:BiddingMutationCoordinator,useValue:coordinator}]});
    const fixture=TestBed.createComponent(BiddingRecoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.componentRef.setInput('feature','supplier');fixture.detectChanges();await tick();fixture.detectChanges();
    let recovered:unknown;fixture.componentInstance.supplierOfferRecovered.subscribe(value=>recovered=value);
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('supplier/bidding/operations/offers/same-submit-key')).flush({state:'unknown'});await tick();expect(coordinator.release).not.toHaveBeenCalled();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();http.expectOne(urls.resolve('supplier/bidding/operations/offers/same-submit-key')).flush({state:'completed',operationType:'supplier-offer-submit',opportunityId:3,offerId:8,httpStatusCode:201,result:{id:8,biddingRequestId:3,rowVersion:'AQIDBAUGBwg='}});await tick();
    expect(coordinator.release).toHaveBeenCalledWith(record);expect(recovered).toEqual({opportunityId:'3',offerId:'8'});expect(fixture.nativeElement.textContent).toContain('Confirmed offer 8');http.verify();fixture.destroy();
  });
});
