import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { BuyerBiddingApi } from './buyer-bidding-api';

describe('Buyer reverse-bidding v2 API',()=>{
  it('uses exact string IDs, row versions and mutation routes',()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(BuyerBiddingApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),id='9223372036854775807',rowVersion='AQIDBAUGBwg=';
    const body={title:'Synthetic',deliveryLocation:'Synthetic',targetBudget:null,durationMinutes:null,requestedStartAtUtc:null,rowVersion,items:[{id,categoryId:3,referenceProductId:null,productName:'Synthetic',quantity:1,specifications:'Synthetic',targetBudget:null}]};
    api.create(body).subscribe();let req=http.expectOne(urls.resolve('buyer/bidding/requests/v2'));expect(req.request.method).toBe('POST');expect(req.request.body.items[0].id).toBe(id);req.flush({});
    api.edit(id,body).subscribe();req=http.expectOne(urls.resolve(`buyer/bidding/requests/v2/${id}`));expect(req.request.method).toBe('PUT');expect(req.request.body.rowVersion).toBe(rowVersion);req.flush({});
    api.deleteDraft(id,rowVersion).subscribe();req=http.expectOne(r=>r.url===urls.resolve(`buyer/bidding/requests/v2/${id}`));expect(req.request.method).toBe('DELETE');expect(req.request.params.get('rowVersion')).toBe(rowVersion);req.flush(null,{status:204,statusText:'No Content'});
    api.publish(id,rowVersion).subscribe();req=http.expectOne(urls.resolve(`buyer/bidding/requests/v2/${id}/publish`));expect(req.request.body).toEqual({rowVersion});req.flush({});
    api.cancel(id,rowVersion,'Synthetic reason').subscribe();req=http.expectOne(urls.resolve(`buyer/bidding/requests/v2/${id}/cancel`));expect(req.request.body).toEqual({rowVersion,reason:'Synthetic reason'});req.flush({});
    api.extend(id,rowVersion,15,'Synthetic reason').subscribe();req=http.expectOne(urls.resolve(`buyer/bidding/requests/v2/${id}/extend`));expect(req.request.body).toEqual({rowVersion,extensionMinutes:15,reason:'Synthetic reason'});req.flush({biddingRequestId:id,rowVersion});http.verify();
  });
});
