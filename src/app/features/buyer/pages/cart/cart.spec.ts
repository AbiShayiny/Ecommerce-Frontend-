import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe,expect,it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { CartComponent } from './cart';

describe('cart page',()=>{ it('renders server prices and unavailable items and removes by product ID',()=>{ const session=signal({status:'authenticated',role:'Buyer',userId:'one',expiresAt:Date.now()+100000}); TestBed.configureTestingModule({imports:[CartComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1,isBuyerSignedIn:()=>true}}]}); const fixture=TestBed.createComponent(CartComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl); fixture.detectChanges(); http.expectOne(urls.resolve('cart')).flush({items:[{productId:7,productName:'Actual product',image:null,unitPrice:12.5,quantity:2,availableStock:1,isAvailable:false,supplierId:1,supplierBusinessName:'Seller',lineTotal:25}],totalQuantity:2,cartTotal:25,currency:'LKR'}); fixture.detectChanges(); const text=fixture.nativeElement.textContent; expect(text).toContain('Actual product'); expect(text).toContain('25.00'); expect(text).toContain('Unavailable or insufficient stock'); expect(text).toContain('Checkout is not yet connected'); const buttons=Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]; buttons.find(b=>b.textContent?.trim()==='Remove')!.click(); const req=http.expectOne(urls.resolve('cart/items/7')); expect(req.request.method).toBe('DELETE'); req.flush(null,{status:204,statusText:'No Content'}); http.expectOne(urls.resolve('cart')).flush({items:[],totalQuantity:0,cartTotal:0,currency:'LKR'}); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('cart is empty'); http.verify(); fixture.destroy(); }); });
