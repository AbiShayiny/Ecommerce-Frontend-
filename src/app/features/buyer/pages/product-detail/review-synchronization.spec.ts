import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { PublicProductsService } from '../../../../core/api/public-products.service';
import { AuthService } from '../../../../core/services/auth.service';
import { BuyerCartStore } from '../../../../core/services/buyer-cart.store';
import { BuyerReviewComponent } from '../order-detail/buyer-review';
import { PublicProductDetailComponent } from './public-product-detail';
const orderId='11111111-1111-4111-8111-111111111111',etag='"AAAAAAAAAAE="';
const item={productId:7,productName:'Synthetic product',quantity:1,unitPrice:25,lineTotal:25};
const order={orderId,supplierId:3,supplierBusinessName:'Seller',orderPaymentState:2,total:25,currency:'LKR',payment:{method:2,status:3,amountDue:25,confirmedAtUtc:null},items:[item],createdAtUtc:null,fulfillmentProgress:'Collected',preparingAtUtc:null,readyAtUtc:'2026-01-01T00:00:00Z',collectedAtUtc:'2026-01-02T00:00:00Z',paymentInstructions:null};
const review={id:9,orderId,productId:7,etag,rating:5,comment:'Created comment',createdAtUtc:'2026-01-01T00:00:00Z',reviewerDisplayName:'Anonymous'};
const product={id:7,name:'Synthetic product',description:'Description',categoryId:3,category:{id:3,code:'phones',name:'Phones'},price:25,isInStock:true,warrantyDurationMonths:1,createdAt:'2026-01-01T00:00:00Z',supplier:{businessName:'Seller'},specifications:[],images:[]};
@Component({standalone:true,imports:[BuyerReviewComponent],template:'<app-buyer-review [order]="order" [item]="item" />'}) class OrderHost { readonly order=order; readonly item=item; }
@Component({standalone:true,imports:[RouterOutlet],template:'<router-outlet />'}) class RootHost {}
describe('review changes and public product navigation',()=>{
 beforeEach(()=>{localStorage.removeItem(`bidlify-review-pending:one:${orderId}:7`);Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_name:string,_options:unknown,callback:(lock:object)=>unknown)=>Promise.resolve(callback({}))}});});
 it.each(['create','update','delete'] as const)('refreshes public review data after %s',async action=>{
  const session=signal({status:'authenticated',role:'Buyer',userId:'one',expiresAt:Date.now()+100000});
  const cart={status:signal('ready'),busy:signal(false),cart:signal({items:[],totalQuantity:0}),error:signal(''),message:signal(''),add:vi.fn(),load:vi.fn()};
  TestBed.configureTestingModule({imports:[RootHost],providers:[provideRouter([{path:'order',component:OrderHost},{path:'products/:id',component:PublicProductDetailComponent}]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1,isBuyerSignedIn:()=>true}},{provide:BuyerCartStore,useValue:cart},{provide:PublicProductsService,useValue:{detail:()=>of(product),imageUrl:()=>'/image'}}]});
  const f=TestBed.createComponent(RootHost),router=TestBed.inject(Router),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);await router.navigateByUrl('/order');f.detectChanges();
  http.expectOne(r=>r.url===urls.resolve('reviews/mine')).flush({items:[],page:1,pageSize:100,totalCount:0,totalPages:0});const c=f.debugElement.query(By.directive(BuyerReviewComponent)).componentInstance as any;c.rating=5;c.comment=review.comment;c.prepare('create');c.submit();http.expectOne(urls.resolve(`orders/${orderId}/review`)).flush(review,{headers:new HttpHeaders({ETag:etag})});
  if(action==='update'){c.rating=3;c.comment='Updated comment';c.prepare('update');c.submit();const update=http.expectOne(urls.resolve('reviews/9'));expect(update.request.headers.get('If-Match')).toBe(etag);update.flush({...review,etag:'"AAAAAAAAAAI="',rating:3,comment:'Updated comment'},{headers:new HttpHeaders({ETag:'"AAAAAAAAAAI="'})});}
  if(action==='delete'){c.prepare('delete');c.submit();const deletion=http.expectOne(urls.resolve('reviews/9'));expect(deletion.request.headers.get('If-Match')).toBe(etag);deletion.flush(null,{status:204,statusText:'No Content'});}
  await router.navigateByUrl('/products/7');f.detectChanges();const req=http.expectOne(r=>r.url===urls.resolve('products/7/reviews'));expect(req.request.params.get('page')).toBe('1');
  const expected=action==='delete'?{items:[],totalReviewCount:0,averageRating:null,totalPages:0}:action==='update'?{items:[{...review,rating:3,comment:'Updated comment'}],totalReviewCount:8,averageRating:3.75,totalPages:1}:{items:[review],totalReviewCount:7,averageRating:4.25,totalPages:1};
  req.flush({...expected,page:1,pageSize:20});f.detectChanges();const text=f.nativeElement.textContent as string;
  if(action==='delete'){expect(text).toContain('No reviews yet');expect(text).not.toContain('Created comment');expect(text).not.toContain('Average rating');}
  else if(action==='update'){expect(text).toContain('Updated comment');expect(text).toContain('3.75 / 5 (8 reviews)');expect(text).not.toContain('Created comment');}
  else {expect(text).toContain('Created comment');expect(text).toContain('4.25 / 5 (7 reviews)');}
  http.verify();f.destroy();
 });
});
