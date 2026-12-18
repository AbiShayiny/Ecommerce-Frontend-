import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { AdminBiddingApi } from './admin-bidding-api';
import { BuyerBiddingApi } from './buyer-bidding-api';

describe('integrated bidding contracts', () => {
  it('uses backend lifecycle, offer, comparison and award contracts',()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(BuyerBiddingApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),row='AQIDBAUGBwg=';
    const detail={id:3,settingsVersionId:1,items:[],rowVersion:row};
    api.backendPublish('3',row).subscribe();let req=http.expectOne(urls.resolve('buyer/bidding/requests/3/publish'));expect(req.request.body).toEqual({rowVersion:row});req.flush(detail);
    api.backendCancel('3',row,'Reason').subscribe();req=http.expectOne(urls.resolve('buyer/bidding/requests/3/cancel'));expect(req.request.body).toEqual({rowVersion:row,reason:'Reason'});req.flush(detail);
    api.backendExtend('3',row,30).subscribe();req=http.expectOne(urls.resolve('buyer/bidding/requests/3/extend'));expect(req.request.body).toEqual({rowVersion:row,extensionMinutes:30});req.flush({});
    api.backendOffers('3').subscribe(v=>expect(v.biddingRequestId).toBe('3'));req=http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests/3/offers'));req.flush({biddingRequestId:3,offers:[],page:1,pageSize:20,totalCount:0,totalPages:0});
    api.backendOffer('3','7').subscribe(v=>expect(v.id).toBe('7'));http.expectOne(urls.resolve('buyer/bidding/requests/3/offers/7')).flush({id:7,biddingRequestId:3,items:[]});
    api.backendComparison('3').subscribe();http.expectOne(urls.resolve('buyer/bidding/requests/3/offers/compare')).flush({biddingRequestId:3,items:[]});
    const award={id:9,biddingRequestId:3,items:[{biddingRequestItemId:5,offerId:7}]};
    api.backendCreateAward('3',row,[{biddingRequestItemId:'5',offerId:'7'}]).subscribe(v=>expect(v.id).toBe('9'));req=http.expectOne(urls.resolve('buyer/bidding/requests/3/award'));expect(req.request.body).toEqual({requestRowVersion:row,items:[{biddingRequestItemId:5,offerId:7}]});req.flush(award);
    api.backendAward('3').subscribe();http.expectOne(urls.resolve('buyer/bidding/requests/3/award')).flush(award);
    expect(()=>api.backendCreateAward('3',row,[{biddingRequestItemId:'9223372036854775807',offerId:'7'}])).toThrow();http.verify();
  });
  it('converts an award using the backend conversion contract', () => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(BuyerBiddingApi), http=TestBed.inject(HttpTestingController), urls=TestBed.inject(ApiUrl);
    let award='';api.convertAward('9',2).subscribe(result=>award=result.awardId);
    const request=http.expectOne(urls.resolve('buyer/bidding/requests/9/award/order'));
    expect(request.request.method).toBe('POST');expect(request.request.body).toEqual({paymentMethod:2});
    request.flush({biddingRequestId:9,awardId:15,status:'Converted',currency:'LKR',total:50,convertedAtUtc:'2026-12-18T00:00:00Z',orders:[{orderId:'f88704d3-cbc7-4dfc-ab8e-cbe516637729',orderStatus:1,paymentStatus:1,currency:'LKR',total:50,items:[{biddingAwardItemId:19,biddingOfferId:20,biddingRequestItemId:21,quantity:1,unitPrice:50,lineTotal:50}]}]});
    expect(award).toBe('15');http.verify();
  });
  it('reads and updates admin settings using numeric version IDs', () => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(AdminBiddingApi), http=TestBed.inject(HttpTestingController), urls=TestBed.inject(ApiUrl);
    const settings={minimumDurationMinutes:60,maximumDurationMinutes:10080,defaultDurationMinutes:1440,awardWindowMinutes:2880,allowScheduledBidding:true,allowExtensions:true,maximumExtensions:1,maximumExtensionMinutes:1440,enableDeadlineReminders:true,reminderBeforeMinutes:30};
    let id=''; api.settings().subscribe(value=>id=value.id);
    http.expectOne(urls.resolve('admin/bidding/settings')).flush({id:1,effectiveAtUtc:'2026-12-07T00:00:00Z',changedByAdminUserId:null,changeReason:'Initial',settings});
    expect(id).toBe('1');
    api.updateSettings({expectedCurrentVersionId:id,changeReason:'Update',settings}).subscribe();
    const update=http.expectOne(urls.resolve('admin/bidding/settings'));
    expect(update.request.method).toBe('PUT'); expect(update.request.body.expectedCurrentVersionId).toBe(1);
    update.flush({id:2,effectiveAtUtc:'2026-12-08T00:00:00Z',changedByAdminUserId:null,changeReason:'Update',settings});
    expect(()=>api.updateSettings({expectedCurrentVersionId:'9007199254740992',changeReason:'Update',settings})).toThrow();
    http.verify();
  });

  it('uses buyer request routes and converts numeric response IDs safely', () => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(BuyerBiddingApi), http=TestBed.inject(HttpTestingController), urls=TestBed.inject(ApiUrl);
    let id='';api.list(1).subscribe(page=>id=page.items[0].id);
    const list=http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests'));
    list.flush({items:[{id:42,title:'Request',status:'Draft',itemCount:1,createdAtUtc:'',updatedAtUtc:'',startAtUtc:null,endAtUtc:null}],page:1,pageSize:20,totalCount:1});
    expect(id).toBe('42');
    const body={title:'Request',deliveryLocation:'Colombo',targetBudget:null,durationMinutes:null,requestedStartAtUtc:null,items:[{id:'7',categoryId:1,referenceProductId:null,productName:'Item',quantity:1,specifications:'Specs',targetBudget:null}]};
    api.edit(id,body).subscribe(); const edit=http.expectOne(urls.resolve('buyer/bidding/requests/42'));
    expect(edit.request.body.items[0].id).toBe(7);
    edit.flush({...body,id:42,settingsVersionId:null,items:[{...body.items[0],id:7,displayOrder:0}]});
    http.verify();
  });
});
