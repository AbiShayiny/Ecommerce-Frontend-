import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { SupplierBiddingApi } from './supplier-bidding-api';

describe('SupplierBiddingApi', () => {
  it('uses v2 routes and preserves Int64 identifiers as decimal strings', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const api = TestBed.inject(SupplierBiddingApi), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    const max = '9223372036854775807';
    api.opportunities().subscribe(page => expect(page.items[0].id).toBe(max));
    const opportunities = http.expectOne(r => r.url === urls.resolve('supplier/bidding/requests/v2') && r.params.get('page') === '1');
    opportunities.flush({ items: [{ id: max, title: 'Fixture', startAtUtc: null, endAtUtc: null, itemCount: 1, applicableItemCount: 1 }], page: 1, pageSize: 25, totalCount: 1 });
    api.opportunity(max).subscribe(detail => expect(detail.request.id).toBe(max));
    const detail = http.expectOne(urls.resolve(`supplier/bidding/requests/v2/${max}`));
    detail.flush({ request: { id: max, title: 'Fixture', startAtUtc: null, endAtUtc: null, itemCount: 1, applicableItemCount: 1 }, targetBudget: null, items: [], ownBid: null });
    api.offer(max).subscribe(bid => expect(bid.id).toBe(max));
    http.expectOne(urls.resolve(`supplier/bidding/bids/v2/${max}`)).flush({ id: max, biddingRequestId: max, items: [] });
    http.verify();
  });

  it('serializes offer create, revise and withdrawal contracts without number conversion', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const api=TestBed.inject(SupplierBiddingApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),id='9223372036854775807',requestId='9223372036854775806',rowVersion='AQIDBAUGBwg=';
    const input={items:[{biddingRequestItemId:requestId,productId:8,quantity:1,unitPrice:25,warrantyMonths:0,deliveryDays:3,specifications:null,terms:null}],rowVersion,terms:'Synthetic offer',revisionReason:null};
    api.submit(requestId,input).subscribe();let req=http.expectOne(urls.resolve(`supplier/bidding/requests/v2/${requestId}/bids`));expect(req.request.method).toBe('POST');expect(req.request.body.items[0].biddingRequestItemId).toBe(requestId);req.flush({id,biddingRequestId:requestId,rowVersion,items:[]});
    api.revise(id,{...input,revisionReason:'Synthetic revision'}).subscribe();req=http.expectOne(urls.resolve(`supplier/bidding/bids/v2/${id}`));expect(req.request.method).toBe('PUT');expect(req.request.body.rowVersion).toBe(rowVersion);req.flush({id,biddingRequestId:requestId,rowVersion,items:[]});
    api.withdraw(id,{rowVersion,reason:'Synthetic withdrawal'}).subscribe();req=http.expectOne(urls.resolve(`supplier/bidding/bids/v2/${id}/withdraw`));expect(req.request.method).toBe('POST');expect(req.request.body).toEqual({rowVersion,reason:'Synthetic withdrawal'});req.flush({id,biddingRequestId:requestId,rowVersion,items:[]});http.verify();
  });
});
