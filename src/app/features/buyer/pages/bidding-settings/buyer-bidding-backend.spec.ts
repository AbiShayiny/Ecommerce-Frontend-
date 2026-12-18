import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { BiddingSettingsComponent } from './bidding-settings';

describe('buyer bidding backend page',()=>{
  it('refreshes the request and award after awarding, and does not retain stale offers',()=>{
    TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:()=>1,isBuyerSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),c=fixture.componentInstance as any;fixture.detectChanges();
    http.expectOne(urls.resolve('buyer/bidding/settings')).flush({minimumDurationMinutes:60,maximumDurationMinutes:10080,defaultDurationMinutes:1440,awardWindowMinutes:2880,allowScheduledBidding:true,allowExtensions:true});
    const page={items:[{id:3,title:'Request',status:'Closed',itemCount:1}],page:1,pageSize:20,totalCount:1};http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush(page);
    const detail={id:3,settingsVersionId:null,title:'Request',deliveryLocation:'Colombo',status:'Closed',rowVersion:'AQIDBAUGBwg=',items:[{id:5,categoryId:2,productName:'Phone',quantity:1,specifications:'Details'}]};
    c.loadDetail('3');http.expectOne(urls.resolve('buyer/bidding/requests/3')).flush(detail);c.backendOffers.set({offers:[{id:'7'}]});c.awardSelections['5']='7';c.createBackendAward(c.detail());
    const award={id:9,biddingRequestId:3,status:'Awarded',currency:'LKR',totalAmount:10,items:[{biddingRequestItemId:5,offerId:7,quantity:1,unitPrice:10,lineTotal:10}]};
    const post=http.expectOne(urls.resolve('buyer/bidding/requests/3/award'));expect(post.request.body).toEqual({requestRowVersion:detail.rowVersion,items:[{biddingRequestItemId:5,offerId:7}]});post.flush(award);
    expect(c.backendOffers()).toBeNull();http.expectOne(urls.resolve('buyer/bidding/requests/3')).flush({...detail,status:'Awarded'});
    http.expectNone(r=>r.url===urls.resolve('buyer/bidding/requests/3/offers'));
    http.expectOne(urls.resolve('buyer/bidding/requests/3/award')).flush(award);http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush(page);
    expect(c.detail().status).toBe('Awarded');expect(c.backendAward().id).toBe('9');expect(c.backendError()).toBe('');http.verify();fixture.destroy();
  });
  it('shows every order returned by a confirmed conversion',()=>{
    TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:()=>1,isBuyerSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),c=fixture.componentInstance as any;fixture.detectChanges();
    http.expectOne(urls.resolve('buyer/bidding/settings')).flush({minimumDurationMinutes:60,maximumDurationMinutes:10080,defaultDurationMinutes:1440,awardWindowMinutes:2880,allowScheduledBidding:true,allowExtensions:true});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({items:[{id:3,title:'Request',status:'Awarded',itemCount:1}],page:1,pageSize:20,totalCount:1});
    const detail={id:3,settingsVersionId:null,title:'Request',deliveryLocation:'Colombo',status:'Awarded',rowVersion:'AQIDBAUGBwg=',items:[]};c.loadDetail('3');http.expectOne(urls.resolve('buyer/bidding/requests/3')).flush(detail);
    const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];c.convertBackendAward(c.detail());
    const request=http.expectOne(urls.resolve('buyer/bidding/requests/3/award/order'));expect(request.request.body).toEqual({paymentMethod:2});request.flush({biddingRequestId:3,awardId:9,status:'Converted',currency:'LKR',total:20,orders:ids.map(orderId=>({orderId,items:[]}))});
    fixture.detectChanges();for(const id of ids)expect(fixture.nativeElement.textContent).toContain(id);http.verify();fixture.destroy();
  });
  it('loads a request and publishes with its row version, then refreshes',()=>{
    TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:()=>1,isBuyerSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),c=fixture.componentInstance as any;fixture.detectChanges();
    http.expectOne(urls.resolve('buyer/bidding/settings')).flush({minimumDurationMinutes:60,maximumDurationMinutes:10080,defaultDurationMinutes:1440,awardWindowMinutes:2880,allowScheduledBidding:true,allowExtensions:true});
    const page={items:[{id:3,title:'Request',status:'Draft',itemCount:1}],page:1,pageSize:20,totalCount:1};http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush(page);
    const row='AQIDBAUGBwg=',detail={id:3,settingsVersionId:null,title:'Request',deliveryLocation:'Colombo',status:'Draft',rowVersion:row,items:[{id:5,categoryId:2,productName:'Phone',quantity:1,specifications:'Details'}]};
    c.loadDetail('3');http.expectOne(urls.resolve('buyer/bidding/requests/3')).flush(detail);fixture.detectChanges();
    c.prepareLifecycle('publish',c.detail());c.runLifecycle();const req=http.expectOne(urls.resolve('buyer/bidding/requests/3/publish'));expect(req.request.body).toEqual({rowVersion:row});req.flush({...detail,settingsVersionId:1,status:'Open'});
    http.expectOne(r=>r.url===urls.resolve('buyer/bidding/requests')).flush({...page,items:[{...page.items[0],status:'Open'}]});http.verify();fixture.destroy();
  });
});
