import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from './api-auth.interceptor';
import { ApiUrl } from './api-url';
import { BuyerReviewsApi } from './buyer-reviews-api';
import { AuthService } from '../services/auth.service';
describe('Buyer review mutation API',()=>{
 it('sends authenticated routes and version preconditions without retries',()=>{
  const session=signal({status:'authenticated',role:'Buyer',expiresAt:Date.now()+100000,userId:'one'});
  TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([apiAuthInterceptor])),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}}]});
  TestBed.inject(ApiAccessToken).set('synthetic-token'); const api=TestBed.inject(BuyerReviewsApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),tag='"review-639029376000000000"';
  api.getOwned('order',7).subscribe();let req=http.expectOne(urls.resolve('orders/order/reviews/7'));expect(req.request.method).toBe('GET');expect(req.request.headers.get('Authorization')).toBe('Bearer synthetic-token');req.flush({id:'2',rating:5,comment:null,createdAtUtc:'2026-01-01T00:00:00Z',reviewerDisplayName:'Anonymous'},{headers:new HttpHeaders({ETag:tag})});
  api.create('order',7,{rating:5,comment:null}).subscribe();req=http.expectOne(urls.resolve('orders/order/review'));expect(req.request.method).toBe('POST');expect(req.request.body).toEqual({productId:7,rating:5,comment:null});expect(req.request.headers.get('Authorization')).toBe('Bearer synthetic-token');req.flush({id:'2',rating:5,comment:null,createdAtUtc:'2026-01-01T00:00:00Z',reviewerDisplayName:'Anonymous'},{headers:new HttpHeaders({ETag:tag})});
  api.update('9223372036854775807',{rating:4,comment:'Changed'},tag).subscribe();req=http.expectOne(urls.resolve('reviews/9223372036854775807'));expect(req.request.method).toBe('PUT');expect(req.request.headers.get('If-Match')).toBe(tag);expect(req.request.body).toEqual({rating:4,comment:'Changed'});req.flush({id:'9223372036854775807',rating:4,comment:'Changed',createdAtUtc:'2026-01-01T00:00:00Z',reviewerDisplayName:'Anonymous'},{headers:new HttpHeaders({ETag:tag})});
  api.delete('9223372036854775807',tag).subscribe();req=http.expectOne(urls.resolve('reviews/9223372036854775807'));expect(req.request.method).toBe('DELETE');expect(req.request.headers.get('If-Match')).toBe(tag);req.flush(null,{status:204,statusText:'No Content'});http.verify();
 });
 it('discovers only server-issued operation receipts for an order item',()=>{
  const session=signal({status:'authenticated',role:'Buyer',expiresAt:Date.now()+100000,userId:'one'});
  TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([apiAuthInterceptor])),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}}]});
  TestBed.inject(ApiAccessToken).set('synthetic-token');const api=TestBed.inject(BuyerReviewsApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
  api.discover('order-1',7).subscribe();const req=http.expectOne(r=>r.url===urls.resolve('review-operations')&&r.params.get('orderId')==='order-1'&&r.params.get('productId')==='7');expect(req.request.method).toBe('GET');expect(req.request.headers.get('Authorization')).toBe('Bearer synthetic-token');req.flush({items:[]});http.verify();
 });
});
