import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { BiddingSettingsComponent, BUYER_BIDDING_LIFECYCLE_ENABLED } from './bidding-settings';

describe('buyer bidding settings',()=>{
  function setupRequest(status='Closed') {
    const version=signal(1),signedIn=signal(true);
    TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isBuyerSignedIn:()=>signedIn()}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),c=fixture.componentInstance as any;fixture.detectChanges();
    http.expectOne(urls.resolve('buyer/bidding/settings')).flush({minimumDurationMinutes:30,maximumDurationMinutes:100,defaultDurationMinutes:60,awardWindowMinutes:45,allowScheduledBidding:true,allowExtensions:true});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[{id:3,title:'Request',status,itemCount:1}],page:1,pageSize:20,totalCount:1});
    c.loadDetail('3');http.expectOne(urls.resolve('buyer/bidding/requests/3')).flush({id:3,settingsVersionId:null,title:'Request',deliveryLocation:'Colombo',status,rowVersion:'AQIDBAUGBwg=',items:[{id:5,categoryId:3,productName:'Desk',quantity:1,specifications:'Wood'}]});
    return {fixture,http,urls,c,version,signedIn};
  }
  it('renders supported comparison information and rejects stale session results',()=>{
    const {fixture,http,urls,c,version,signedIn}=setupRequest();c.loadBackendComparison('3');let req=http.expectOne(urls.resolve('buyer/bidding/requests/3/offers/compare'));
    req.flush({biddingRequestId:3,items:[{biddingRequestItemId:5,requestedQuantity:1,compatibleQuotesByCurrency:[{currency:'LKR',quotes:[{offerId:7,lineTotal:25}]}],incompatibleQuantityQuotes:[]}]});fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Offer 7');
    c.loadBackendComparison('3');req=http.expectOne(urls.resolve('buyer/bidding/requests/3/offers/compare'));version.set(2);signedIn.set(false);fixture.detectChanges();req.flush({biddingRequestId:3,items:[]});expect(c.backendComparison()).toBeNull();http.verify();fixture.destroy();
  });
  it('reads the actual award using safe identifiers',()=>{
    const {fixture,http,urls,c}=setupRequest('Awarded');c.loadBackendAward('3');http.expectOne(urls.resolve('buyer/bidding/requests/3/award')).flush({id:9,biddingRequestId:3,status:'Awarded',currency:'LKR',totalAmount:25,items:[{biddingRequestItemId:5,offerId:7}]});expect(c.backendAward().id).toBe('9');expect(c.backendAward().items[0].offerId).toBe('7');http.verify();fixture.destroy();
  });
  it('shows offer loading and errors and retries the supported endpoint',()=>{
    const {fixture,http,urls,c}=setupRequest();c.loadBackendOffers('3',1);fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Loading bidding information');let req=http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests/3/offers'));expect(req.request.params.get('page')).toBe('1');req.flush({}, {status:503,statusText:'Unavailable'});expect(c.backendError()).toContain('unavailable');
    c.loadBackendOffers('3',1);req=http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests/3/offers'));req.flush({biddingRequestId:3,offers:[],page:1,pageSize:20,totalCount:0,totalPages:0});expect(c.backendOffers().offers).toEqual([]);http.verify();fixture.destroy();
  });
  it('discards a conversion response after an account change',()=>{
    const {fixture,http,urls,c,version,signedIn}=setupRequest('Awarded');c.convertBackendAward(c.detail());const req=http.expectOne(urls.resolve('buyer/bidding/requests/3/award/order'));expect(req.request.body).toEqual({paymentMethod:2});
    version.set(2);signedIn.set(false);fixture.detectChanges();req.flush({biddingRequestId:3,awardId:9,orders:[{orderId:'11111111-1111-4111-8111-111111111111',items:[]}]});expect(c.convertedOrderIds()).toEqual([]);http.verify();fixture.destroy();
  });
  it('handles comparison conflicts without requesting unsupported ranking',()=>{
    const {fixture,http,urls,c}=setupRequest();c.loadBackendComparison('3');http.expectOne(urls.resolve('buyer/bidding/requests/3/offers/compare')).flush({}, {status:409,statusText:'Conflict'});expect(c.backendError()).toContain('current request status');http.expectNone(r=>r.url.includes('/ranking'));http.verify();fixture.destroy();
  });
  it('uses request detail as the current lifecycle state without loading an unsupported timeline',()=>{
    const {fixture,http,c}=setupRequest('Open');fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Status: Open');expect(c.detail().rowVersion).toBe('AQIDBAUGBwg=');http.expectNone(r=>r.url.includes('/timeline')||r.url.includes('/lifecycle'));http.verify();fixture.destroy();
  });
  it('disables offer and comparison controls after the request is awarded',()=>{
    const {fixture,http}=setupRequest('Awarded');fixture.detectChanges();const buttons=Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    expect(buttons.find(b=>b.textContent?.includes('View offers'))?.disabled).toBe(true);expect(buttons.find(b=>b.textContent?.includes('Compare offers'))?.disabled).toBe(true);http.expectNone(r=>r.url.includes('/offers'));http.verify();fixture.destroy();
  });
  it('loads the actual Buyer settings and hides stale responses after a session change',()=>{
    const version=signal(1), signedIn=signal(true);
    TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isBuyerSignedIn:()=>signedIn()}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent), http=TestBed.inject(HttpTestingController), urls=TestBed.inject(ApiUrl);
    fixture.detectChanges(); const req=http.expectOne(urls.resolve('buyer/bidding/settings')); expect(req.request.method).toBe('GET');
    const list=http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')); expect(list.request.params.get('page')).toBe('1');
    version.set(2); signedIn.set(false); fixture.detectChanges();
    req.flush({minimumDurationMinutes:30,maximumDurationMinutes:100,defaultDurationMinutes:60,awardWindowMinutes:45,allowScheduledBidding:true,allowExtensions:false,maximumExtensions:0,maximumExtensionMinutes:0,enableDeadlineReminders:false,reminderBeforeMinutes:0});
    list.flush({items:[{id:42,settingsVersionId:null,title:'Private request',status:0,itemCount:1}],page:1,pageSize:20,totalCount:1});
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).not.toContain('30 minutes'); expect(fixture.nativeElement.textContent).not.toContain('Private request'); http.verify();
  });
  it('renders a request with a safely represented numeric identifier',()=>{
    const version=signal(1); TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isBuyerSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.detectChanges();
    http.expectOne(urls.resolve('buyer/bidding/settings')).flush({minimumDurationMinutes:30,maximumDurationMinutes:100,defaultDurationMinutes:60,awardWindowMinutes:45,allowScheduledBidding:true,allowExtensions:false});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[{id:42,settingsVersionId:null,title:'Synthetic request',status:0,itemCount:1}],page:1,pageSize:20,totalCount:1});fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Synthetic request');
    (Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]).find(b=>b.textContent?.includes('Synthetic request'))!.click();
    http.expectOne(urls.resolve('buyer/bidding/requests/42')).flush({id:42,settingsVersionId:null,title:'Synthetic request',deliveryLocation:'Example',rowVersion:'AQIDBAUGBwg=',status:'Draft',items:[{id:42,categoryId:3,referenceProductId:null,productName:'Device',quantity:2,specifications:'Synthetic',targetBudget:null,displayOrder:0}]});fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Device');expect(fixture.nativeElement.textContent).toContain('Publish request');http.verify();
  });
  it('creates a draft after loading an active category',()=>{
    const version=signal(1);TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isBuyerSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.detectChanges();
    http.expectOne(urls.resolve('buyer/bidding/settings')).flush({minimumDurationMinutes:30,maximumDurationMinutes:100,defaultDurationMinutes:60,awardWindowMinutes:45,allowScheduledBidding:false,allowExtensions:false});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[],page:1,pageSize:20,totalCount:0});
    const c=fixture.componentInstance as any;c.startCreate();http.expectOne(urls.resolve('categories')).flush([{id:3,code:'synthetic',name:'Synthetic category',description:null,parentId:2,parentCategoryId:2,isActive:true}]);
    c.draft={title:'Synthetic request',deliveryLocation:'Synthetic location',targetBudget:null,durationMinutes:null,requestedStartAtUtc:null,items:[{categoryId:3,referenceProductId:null,productName:'Synthetic product',quantity:2,specifications:'Synthetic requirements',targetBudget:null}]};c.saveDraft();
    const post=http.expectOne(urls.resolve('buyer/bidding/requests'));expect(post.request.method).toBe('POST');expect(post.request.body.items[0]).not.toHaveProperty('id');expect(post.request.body.title).toBe('Synthetic request');
    post.flush({id:42,settingsVersionId:null,title:'Synthetic request',deliveryLocation:'Synthetic location',status:'Draft',rowVersion:'AQIDBAUGBwg=',items:[{id:42,categoryId:3,referenceProductId:null,productName:'Synthetic product',quantity:2,specifications:'Synthetic requirements',targetBudget:null,displayOrder:0}]});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[{id:42,settingsVersionId:null,title:'Synthetic request',status:'Draft',itemCount:1}],page:1,pageSize:20,totalCount:1});expect(c.detail().id).toBe('42');http.verify();fixture.destroy();
  });
  it('edits and deletes only the currently loaded draft with its row version',()=>{
    const version=signal(1);TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isBuyerSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.detectChanges();
    http.expectOne(urls.resolve('buyer/bidding/settings')).flush({minimumDurationMinutes:30,maximumDurationMinutes:100,defaultDurationMinutes:60,awardWindowMinutes:45,allowScheduledBidding:false,allowExtensions:false});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[{id:42,settingsVersionId:null,title:'Draft',status:'Draft',itemCount:1}],page:1,pageSize:20,totalCount:1});
    const c=fixture.componentInstance as any;c.loadDetail('42');http.expectOne(urls.resolve('buyer/bidding/requests/42')).flush({id:42,settingsVersionId:null,title:'Draft',deliveryLocation:'Location',rowVersion:'AQIDBAUGBwg=',status:'Draft',items:[{id:43,categoryId:3,referenceProductId:null,productName:'Item',quantity:1,specifications:'Specs',targetBudget:null,displayOrder:0}]});
    c.startEdit(c.detail());http.expectOne(urls.resolve('categories')).flush([{id:3,code:'synthetic',name:'Category',description:null,parentId:2,parentCategoryId:2,isActive:true}]);c.draft.title='Edited draft';c.saveDraft();
    const put=http.expectOne(urls.resolve('buyer/bidding/requests/42'));expect(put.request.method).toBe('PUT');expect(put.request.body.rowVersion).toBe('AQIDBAUGBwg=');expect(put.request.body.items[0].id).toBe(43);
    put.flush({id:42,settingsVersionId:null,title:'Edited draft',deliveryLocation:'Location',rowVersion:'AgMEBQYHCAk=',status:'Draft',items:[{id:43,categoryId:3,referenceProductId:null,productName:'Item',quantity:1,specifications:'Specs',targetBudget:null,displayOrder:0}]});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[{id:42,settingsVersionId:null,title:'Edited draft',status:'Draft',itemCount:1}],page:1,pageSize:20,totalCount:1});c.prepareDelete(c.detail());c.deleteDraft();
    const del=http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests/42'));expect(del.request.method).toBe('DELETE');expect(del.request.params.get('rowVersion')).toBe('AgMEBQYHCAk=');del.flush(null,{status:204,statusText:'No Content'});http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[],page:1,pageSize:20,totalCount:0});http.verify();fixture.destroy();
  });
  it('rejects an unsafe numeric identifier before displaying the request',()=>{
    const version=signal(1); TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isBuyerSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.detectChanges();
    http.expectOne(urls.resolve('buyer/bidding/settings')).flush({minimumDurationMinutes:30,maximumDurationMinutes:100,defaultDurationMinutes:60,awardWindowMinutes:45,allowScheduledBidding:true,allowExtensions:false});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[{id:9007199254740992,title:'Unsafe request',status:0,itemCount:1}],page:1,pageSize:20,totalCount:1});fixture.detectChanges();expect(fixture.nativeElement.textContent).not.toContain('Unsafe request');expect(fixture.nativeElement.textContent).toContain('unavailable');http.verify();
  });
});

it('does not dispatch a lifecycle mutation without a selected action',()=>{
  TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:BUYER_BIDDING_LIFECYCLE_ENABLED,useValue:true},{provide:AuthService,useValue:{sessionVersion:signal(1),isBuyerSignedIn:()=>true}}]});
  const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),c=fixture.componentInstance as any;
  fixture.detectChanges();http.expectOne(urls.resolve('buyer/bidding/settings')).flush({});http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[],page:1,pageSize:20,totalCount:0});
  c.runLifecycle();expect(c.lifecycleTarget()).toBeNull();http.expectNone(r=>r.method==='POST'&&r.url.includes('/buyer/bidding/requests/'));http.verify();fixture.destroy();
});