import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { BuyerBiddingApi } from './buyer-bidding-api';

describe('Buyer reverse-bidding v2 API',()=>{
  it('uses exact string IDs, row versions and mutation routes',()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(BuyerBiddingApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),id='7',rowVersion='AQIDBAUGBwg=',operationId='11111111-1111-4111-8111-111111111111';
    const body={title:'Synthetic',deliveryLocation:'Synthetic',targetBudget:null,durationMinutes:null,requestedStartAtUtc:null,rowVersion,items:[{id,categoryId:3,referenceProductId:null,productName:'Synthetic',quantity:1,specifications:'Synthetic',targetBudget:null}]};
    const createBody={...body,rowVersion:undefined,items:body.items.map(({id: _id,...item})=>item)};
    api.create(createBody).subscribe();let req=http.expectOne(urls.resolve('buyer/bidding/requests'));expect(req.request.method).toBe('POST');expect(req.request.body.items[0].id).toBeUndefined();req.flush({id:7,settingsVersionId:null,items:[]});
    api.edit(id,body).subscribe();req=http.expectOne(urls.resolve(`buyer/bidding/requests/${id}`));expect(req.request.method).toBe('PUT');expect(req.request.body.rowVersion).toBe(rowVersion);req.flush({id:7,settingsVersionId:null,items:[]});
    api.deleteDraft(id,rowVersion).subscribe();req=http.expectOne(r=>r.url===urls.resolve(`buyer/bidding/requests/${id}`));expect(req.request.method).toBe('DELETE');expect(req.request.params.get('rowVersion')).toBe(rowVersion);req.flush(null,{status:204,statusText:'No Content'});
    api.publish(id,rowVersion,operationId).subscribe();req=http.expectOne(urls.resolve(`buyer/bidding/requests/v2/${id}/publish`));expect(req.request.body).toEqual({operationId,rowVersion});req.flush({});
    api.cancel(id,rowVersion,'Synthetic reason',operationId).subscribe();req=http.expectOne(urls.resolve(`buyer/bidding/requests/v2/${id}/cancel`));expect(req.request.body).toEqual({operationId,rowVersion,reason:'Synthetic reason'});req.flush({});
    api.extend(id,rowVersion,15,'Synthetic reason',operationId).subscribe();req=http.expectOne(urls.resolve(`buyer/bidding/requests/v2/${id}/extend`));expect(req.request.body).toEqual({operationId,rowVersion,extensionMinutes:15,reason:'Synthetic reason'});req.flush({biddingRequestId:id,rowVersion});http.verify();
  });
});

  it('sends award Int64 values as exact numeric JSON tokens and retains the legacy response as text',()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(BuyerBiddingApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
    const id='9223372036854775807', operationId='11111111-1111-4111-8111-111111111111', row='AQIDBAUGBwg=';
    const input={requestRowVersion:row,paymentMethod:1 as const,allocations:[{biddingRequestItemId:id,supplierBidId:id,supplierBidItemId:id,latestRevisionNumber:2,quotationRowVersion:row}]};
    let result:any; api.confirmAward(id,input,operationId).subscribe(value=>result=value);
    const req=http.expectOne(urls.resolve(`buyer/bidding/requests/${id}/award`));
    expect(req.request.method).toBe('POST');expect(req.request.responseType).toBe('text');
    expect(req.request.body).toBe(`{"operationId":"${operationId}","requestRowVersion":"${row}","paymentMethod":1,"allocations":[{"biddingRequestItemId":${id},"supplierBidId":${id},"supplierBidItemId":${id},"latestRevisionNumber":2,"quotationRowVersion":"${row}"}]}`);
    const response=`{"awardId":"22222222-2222-4222-8222-222222222222","biddingRequestId":${id},"awardedAtUtc":"2026-01-01T00:00:00Z","currency":"LKR","merchandiseTotal":1,"suppliers":[{"supplierId":1,"supplierBusinessName":"Synthetic","orderId":"33333333-3333-4333-8333-333333333333","merchandiseTotal":1,"items":[{"biddingRequestItemId":${id},"supplierBidId":${id},"supplierBidItemId":${id},"productId":1,"productName":"Synthetic","quantity":1,"unitPrice":1,"lineTotal":1}]}]}`;req.flush(response);expect(result.biddingRequestId).toBe(id);expect(result.suppliers[0].items[0].supplierBidId).toBe(id);
    expect(()=>api.confirmAward(id,input,'')).toThrow();expect(()=>api.confirmAward(id,{...input,allocations:[{...input.allocations[0],supplierBidId:'9223372036854775808'}]},operationId)).toThrow();
    expect(()=>api.publish(id,row,'')).toThrow();http.verify();
  });
