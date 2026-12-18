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
  TestBed.inject(ApiAccessToken).set('synthetic-token'); const api=TestBed.inject(BuyerReviewsApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),tag='"AAAAAAAAAAE="';
  const review={id:2,orderId:'order',productId:7,rating:5,comment:null,createdAtUtc:'2026-01-01T00:00:00Z',reviewerDisplayName:'Anonymous',etag:tag};
  api.getOwned('order',7).subscribe(value=>expect(value?.etag).toBe(tag));let req=http.expectOne(r=>r.url===urls.resolve('reviews/mine'));expect(req.request.method).toBe('GET');expect(req.request.headers.get('Authorization')).toBe('Bearer synthetic-token');req.flush({items:[review],page:1,pageSize:100,totalCount:1,totalPages:1});
  api.create('order',7,{rating:5,comment:null}).subscribe(value=>expect(value.etag).toBe(tag));req=http.expectOne(urls.resolve('orders/order/review'));expect(req.request.method).toBe('POST');expect(req.request.body).toEqual({productId:7,rating:5,comment:null});expect(req.request.headers.get('Authorization')).toBe('Bearer synthetic-token');req.flush(review);
  api.update(2,{rating:4,comment:'Changed'},tag).subscribe();req=http.expectOne(urls.resolve('reviews/2'));expect(req.request.method).toBe('PUT');expect(req.request.headers.get('If-Match')).toBe(tag);expect(req.request.body).toEqual({rating:4,comment:'Changed'});req.flush({...review,rating:4,comment:'Changed'},{headers:new HttpHeaders({ETag:tag})});
  api.delete(2,tag).subscribe();req=http.expectOne(urls.resolve('reviews/2'));expect(req.request.method).toBe('DELETE');expect(req.request.headers.get('If-Match')).toBe(tag);req.flush(null,{status:204,statusText:'No Content'});http.verify();
 });
 it('does not return another order item?s review',()=>{
  const session=signal({status:'authenticated',role:'Buyer',expiresAt:Date.now()+100000,userId:'one'});
  TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([apiAuthInterceptor])),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}}]});
  const api=TestBed.inject(BuyerReviewsApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
  api.getOwned('order-1',7).subscribe(value=>expect(value).toBeNull());const req=http.expectOne(r=>r.url===urls.resolve('reviews/mine'));req.flush({items:[{id:1,orderId:'order-2',productId:7}],page:1,pageSize:100,totalCount:1,totalPages:1});http.verify();
 });
 it('searches subsequent pages before concluding that a review is absent',()=>{
  const session=signal({status:'authenticated',role:'Buyer',expiresAt:Date.now()+100000,userId:'one'});
  TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([apiAuthInterceptor])),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}}]});
  const api=TestBed.inject(BuyerReviewsApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
  api.getOwned('order-1',7).subscribe(value=>expect(value?.review.id).toBe(2));
  http.expectOne(r=>r.url===urls.resolve('reviews/mine') && r.params.get('page')==='1').flush({items:[],page:1,pageSize:100,totalCount:101,totalPages:2});
  http.expectOne(r=>r.url===urls.resolve('reviews/mine') && r.params.get('page')==='2').flush({items:[{id:2,orderId:'order-1',productId:7,etag:'"AAAAAAAAAAE="'}],page:2,pageSize:100,totalCount:101,totalPages:2});
  http.verify();
 });
 it('rejects a mismatched body and header ETag without retrying the update',()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const api=TestBed.inject(BuyerReviewsApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl); let failed=false;
  api.update(2,{rating:4,comment:null},'"AAAAAAAAAAE="').subscribe({error:()=>failed=true});
  http.expectOne(urls.resolve('reviews/2')).flush({id:2,etag:'"AAAAAAAAAAE="'},{headers:new HttpHeaders({ETag:'"AAAAAAAAAAI="'})});
  expect(failed).toBe(true); http.expectNone(urls.resolve('reviews/2')); http.verify();
 });
 it('fails closed when pagination totals change while searching',()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const api=TestBed.inject(BuyerReviewsApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl); let failed=false;
  api.getOwned('order-1',7).subscribe({error:()=>failed=true});
  http.expectOne(r=>r.url===urls.resolve('reviews/mine')&&r.params.get('page')==='1').flush({items:[],page:1,pageSize:100,totalCount:101,totalPages:2});
  http.expectOne(r=>r.url===urls.resolve('reviews/mine')&&r.params.get('page')==='2').flush({items:[],page:2,pageSize:100,totalCount:102,totalPages:2});
  expect(failed).toBe(true); http.verify();
 });
});
