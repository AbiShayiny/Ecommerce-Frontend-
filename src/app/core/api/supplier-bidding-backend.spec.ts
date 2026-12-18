import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { SupplierBiddingApi } from './supplier-bidding-api';

describe('supplier bidding backend contracts', () => {
  it('uses the seven backend routes and preserves supported IDs and row versions', () => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(SupplierBiddingApi), http=TestBed.inject(HttpTestingController), urls=TestBed.inject(ApiUrl);
    const opportunity={id:3,status:'Open',startAtUtc:'2026-12-18T00:00:00Z',endAtUtc:'2026-12-19T00:00:00Z',items:[{id:5,categoryId:2,categoryName:'Phones',quantity:1}]};
    const offer={id:7,biddingRequestId:3,status:'Submitted',totalAmount:25,currency:'LKR',createdAtUtc:'2026-12-18T00:00:00Z',rowVersion:'AQIDBAUGBwg=',items:[{biddingRequestItemId:5,quantity:1,unitPrice:25,lineTotal:25}]};
    const detail={...offer,updatedAtUtc:offer.createdAtUtc,requestStatus:'Open',startAtUtc:opportunity.startAtUtc,endAtUtc:opportunity.endAtUtc};
    api.backendOpportunities(2,2).subscribe(page=>expect(page.items[0].id).toBe('3'));
    let req=http.expectOne(r=>r.url===urls.resolve('supplier/bidding/opportunities'));expect(req.request.params.get('page')).toBe('2');expect(req.request.params.get('categoryId')).toBe('2');req.flush({items:[opportunity],page:2,pageSize:25,totalCount:1,totalPages:1});
    api.backendOpportunity('3').subscribe(value=>expect(value.items[0].id).toBe('5'));http.expectOne(urls.resolve('supplier/bidding/opportunities/3')).flush(opportunity);
    api.backendSubmit('3',{items:[{biddingRequestItemId:'5',unitPrice:25}]}).subscribe();req=http.expectOne(urls.resolve('supplier/bidding/opportunities/3/offers'));expect(req.request.method).toBe('POST');expect(req.request.body).toEqual({items:[{biddingRequestItemId:5,unitPrice:25}]});req.flush(offer);
    api.backendOffers().subscribe();req=http.expectOne(r=>r.url===urls.resolve('supplier/bidding/offers'));expect(req.request.params.get('pageSize')).toBe('25');req.flush({items:[detail],page:1,pageSize:25,totalCount:1,totalPages:1});
    api.backendOffer('7').subscribe(value=>expect(value.rowVersion).toBe(offer.rowVersion));http.expectOne(urls.resolve('supplier/bidding/offers/7')).flush(detail);
    api.backendUpdate('7',{items:[{biddingRequestItemId:'5',unitPrice:25}]},offer.rowVersion).subscribe();req=http.expectOne(urls.resolve('supplier/bidding/offers/7'));expect(req.request.method).toBe('PUT');expect(req.request.body).toEqual({items:[{biddingRequestItemId:5,unitPrice:25}],rowVersion:offer.rowVersion});req.flush(detail);
    let status=0;api.backendWithdraw('7',offer.rowVersion).subscribe({error:e=>status=e.status});req=http.expectOne(urls.resolve('supplier/bidding/offers/7/withdraw'));expect(req.request.body).toEqual({rowVersion:offer.rowVersion});req.flush({},{status:409,statusText:'Conflict'});expect(status).toBe(409);
    expect(()=>api.backendSubmit('3',{items:[{biddingRequestItemId:'9223372036854775807',unitPrice:25}]})).toThrow();http.verify();
  });
});
