import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { SUPPLIER_BIDDING_MUTATIONS_ENABLED, SupplierBiddingComponent } from './supplier-bidding';

describe('Supplier bidding page', () => {
  it('loads owned ranking feedback with lossless IDs and ignores a stale session',()=>{
    const version=signal(1),approved=signal(true);TestBed.configureTestingModule({imports:[SupplierBiddingComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isApprovedSupplier:approved}}]});
    const fixture=TestBed.createComponent(SupplierBiddingComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),c=fixture.componentInstance as any,id='9223372036854775807';fixture.detectChanges();http.expectOne(r=>r.url===urls.resolve('supplier/bidding/requests/v2')).flush({items:[],page:1,pageSize:25,totalCount:0});
    const bid={id,biddingRequestId:id,requestTitle:'Synthetic',status:'Active',requestStatus:'Open',rowVersion:'AQIDBAUGBwg=',items:[],totalAmount:12,revisionNumber:1};c.showOffers();http.expectOne(r=>r.url===urls.resolve('supplier/bidding/bids/v2')).flush({items:[bid],page:1,pageSize:25,totalCount:1});c.loadOffer(id);http.expectOne(urls.resolve(`supplier/bidding/bids/v2/${id}`)).flush(bid);c.loadFeedback(id);let req=http.expectOne(urls.resolve(`supplier/bidding/bids/v2/${id}/ranking-feedback`));req.flush({supplierBidId:id,biddingRequestId:id,feedbackAvailable:false,message:'Not enough comparable offers',itemFeedback:[],improvementSuggestions:[],explanation:'Synthetic explanation'});fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Not enough comparable offers');
    c.loadFeedback(id);req=http.expectOne(urls.resolve(`supplier/bidding/bids/v2/${id}/ranking-feedback`));version.set(2);approved.set(false);fixture.detectChanges();req.flush({supplierBidId:id,biddingRequestId:id,feedbackAvailable:true,message:'Stale feedback',itemFeedback:[],improvementSuggestions:[],explanation:''});fixture.detectChanges();expect(fixture.nativeElement.textContent).not.toContain('Stale feedback');http.verify();fixture.destroy();
  });
  it('loads opportunities with exact string IDs and keeps transactions gated', () => {
    const version = signal(1), approved = signal(true);
    TestBed.configureTestingModule({ imports: [SupplierBiddingComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: version, isApprovedSupplier: approved } }] });
    const fixture = TestBed.createComponent(SupplierBiddingComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    fixture.detectChanges();
    http.expectOne(r => r.url === urls.resolve('supplier/bidding/requests/v2')).flush({ items: [{ id: '9223372036854775807', title: 'Open request', startAtUtc: null, endAtUtc: null, itemCount: 1, applicableItemCount: 1 }], page: 1, pageSize: 25, totalCount: 1 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Open request');
    (fixture.componentInstance as any).loadOpportunity('9223372036854775807');
    http.expectOne(urls.resolve('supplier/bidding/requests/v2/9223372036854775807')).flush({ request: { id: '9223372036854775807', title: 'Open request', startAtUtc: null, endAtUtc: null, itemCount: 1, applicableItemCount: 1 }, targetBudget: null, items: [{ id: '9223372036854775807', categoryId: 1, referenceProductId: null, productName: 'Keyboard', quantity: 1, specifications: 'USB', targetBudget: null, canQuote: true }], ownBid: null });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('9223372036854775807');
    expect(fixture.nativeElement.textContent).toContain('gated pending transaction-integrity approval');
    const submit = Array.from(fixture.nativeElement.querySelectorAll('button')).find((button: any) => button.textContent.includes('Submit offer')) as HTMLButtonElement | undefined;
    expect(submit?.disabled).toBe(true);
    expect(TestBed.inject(SUPPLIER_BIDDING_MUTATIONS_ENABLED)).toBe(false);
    fixture.destroy(); http.verify();
  });

  it('discards an opportunity response after the supplier session changes', () => {
    const version = signal(1), approved = signal(true);
    TestBed.configureTestingModule({ imports: [SupplierBiddingComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: version, isApprovedSupplier: approved } }] });
    const fixture = TestBed.createComponent(SupplierBiddingComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    fixture.detectChanges(); const pending = http.expectOne(r => r.url === urls.resolve('supplier/bidding/requests/v2'));
    version.set(2); approved.set(false); fixture.detectChanges();
    pending.flush({ items: [{ id: '9', title: 'Old session', startAtUtc: null, endAtUtc: null, itemCount: 1, applicableItemCount: 1 }], page: 1, pageSize: 25, totalCount: 1 });
    expect(fixture.nativeElement.textContent).not.toContain('Old session');
    fixture.destroy(); http.verify();
  });
});
