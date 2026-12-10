import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { AdminProductDiscoveryComponent } from './admin-product-discovery';

describe('Admin product moderation discovery',()=>{
  it('loads filtered lifecycle and image-state counts then moderates a discovered product',()=>{
    const signedIn=signal(true),version=signal(1);TestBed.configureTestingModule({imports:[AdminProductDiscoveryComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session:()=>({status:signedIn()?'authenticated':'anonymous',role:'Admin'}),sessionVersion:version,isAdminSignedIn:()=>signedIn()}}]});
    const fixture=TestBed.createComponent(AdminProductDiscoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.detectChanges();const list=http.expectOne(r=>r.url===urls.resolve('admin/products/moderation'));expect(list.request.params.get('pageSize')).toBe('25');list.flush({items:[{productId:42,productName:'Synthetic product',categoryId:3,categoryName:'Fixtures',price:9,stockQuantity:5,productStatus:'Published',moderationStatus:'Active',suspensionReason:null,pendingImageCount:0,approvedImageCount:1,rejectedImageCount:0,supplierId:7,supplierBusinessName:'Synthetic supplier',supplierApprovalStatus:'Approved',supplierAccountActive:true}],page:1,pageSize:25,totalCount:1,totalPages:1,hasPreviousPage:false,hasNextPage:false});fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Synthetic product');expect(fixture.nativeElement.textContent).toContain('1 approved');
    const c=fixture.componentInstance as any;c.select(c.page().items[0]);c.reason='Synthetic moderation reason';c.submit();const put=http.expectOne(urls.resolve('admin/products/42/moderation-status'));expect(put.request.body).toEqual({moderationStatus:'Suspended',reason:'Synthetic moderation reason'});put.flush({productId:42,moderationStatus:'Suspended'});http.expectOne(r=>r.url===urls.resolve('admin/products/moderation')).flush({items:[],page:1,pageSize:25,totalCount:0,totalPages:0,hasPreviousPage:false,hasNextPage:false});http.verify();fixture.destroy();
  });
  it('discards discovery responses after an admin session change',()=>{
    const signedIn=signal(true),version=signal(1);TestBed.configureTestingModule({imports:[AdminProductDiscoveryComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session:()=>({status:signedIn()?'authenticated':'anonymous',role:'Admin'}),sessionVersion:version,isAdminSignedIn:()=>signedIn()}}]});const fixture=TestBed.createComponent(AdminProductDiscoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.detectChanges();const pending=http.expectOne(r=>r.url===urls.resolve('admin/products/moderation'));version.set(2);signedIn.set(false);fixture.detectChanges();pending.flush({items:[{productId:42,productName:'Old private product'}]});expect(fixture.nativeElement.textContent).not.toContain('Old private product');fixture.destroy();http.verify();
  });
});
