import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { SupplierProductsComponent } from '../products/products';
import { SupplierProductCreateComponent } from './product-create';
import { SupplierProductDetailComponent } from '../product-detail/product-detail';

const all = [{ id: 1, code: 'electronics', name: 'Electronics', description: null, parentId: null, parentCategoryId: null, isActive: true }, { id: 2, code: 'parts', name: 'Parts', description: null, parentId: 1, parentCategoryId: 1, isActive: true }, { id: 3, code: 'item', name: 'Item', description: null, parentId: 2, parentCategoryId: 2, isActive: true }, { id: 4, code: 'other', name: 'Other', description: null, parentId: 2, parentCategoryId: 2, isActive: true }];
function setup(component: any, version = signal(1), approved = signal(true)) { TestBed.configureTestingModule({ imports: [component], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: version, isApprovedSupplier: approved } }, { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '7' } } } }] }); const fixture = TestBed.createComponent(component); const http = TestBed.inject(HttpTestingController); const urls = TestBed.inject(ApiUrl); fixture.detectChanges(); return { fixture, http, urls, version, approved }; }

describe('supplier product integration', () => {
  it('shows assigned active main categories and excludes unassigned or inactive categories', () => {
    const { fixture, http, urls } = setup(SupplierProductCreateComponent);
    const main = { id: 5, code: 'laptops', name: 'Laptops & Computers', description: null, parentId: 1, parentCategoryId: 1, isActive: true };
    const inactive = { ...main, id: 6, code: 'inactive', name: 'Inactive category', isActive: false };
    const outsideRoot = { ...main, id: 7, code: 'outside', name: 'Outside root', parentId: null, parentCategoryId: null };
    const outsideChild = { ...main, id: 8, code: 'outside-child', name: 'Outside category', parentId: 7, parentCategoryId: 7 };
    http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [5, 6, 8] });
    http.expectOne(urls.resolve('categories')).flush([...all, main, inactive, outsideRoot, outsideChild]); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Laptops & Computers');
    expect(fixture.nativeElement.textContent).not.toContain('Inactive category');
    expect(fixture.nativeElement.textContent).not.toContain('Outside category');
    expect(fixture.nativeElement.textContent).not.toContain('Parts');
    fixture.destroy(); http.verify();
  });
  it('does not start creation after a same-role switch before reset effects', () => {
    const {fixture,http,urls,version}=setup(SupplierProductCreateComponent); const c=fixture.componentInstance as any;
    http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[3]}); http.expectOne(urls.resolve('categories')).flush(all);
    c.name='Phone'; c.description='Description'; c.categoryId=3; c.price=10; c.stock=1; c.warranty=1; c.prepare(); version.set(2); c.create();
    http.expectNone(r => r.url === urls.resolve('supplier/categories')); fixture.destroy(); http.verify();
  });
  it('does not create when authority changes during the assignment recheck', () => {
    const {fixture,http,urls,version}=setup(SupplierProductCreateComponent); const c=fixture.componentInstance as any;
    http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[3]}); http.expectOne(urls.resolve('categories')).flush(all);
    c.name='Phone'; c.description='Description'; c.categoryId=3; c.price=10; c.stock=1; c.warranty=1; c.prepare(); c.create();
    const assigned=http.expectOne(urls.resolve('supplier/categories')), categories=http.expectOne(urls.resolve('categories')); version.set(2); assigned.flush({categoryIds:[3]}); categories.flush(all);
    http.expectNone(r=>r.method==='POST'); fixture.destroy(); http.verify();
  });
  it('keeps a confirmed draft across a same-session token refresh', () => {
    const expires=signal(1);
    TestBed.configureTestingModule({imports:[SupplierProductCreateComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:()=>1,isApprovedSupplier:()=>expires()>0}}]});
    const fixture=TestBed.createComponent(SupplierProductCreateComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),c=fixture.componentInstance as any; fixture.detectChanges();
    http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[3]}); http.expectOne(urls.resolve('categories')).flush(all);
    c.name='Phone'; c.description='Description'; c.categoryId=3; c.price=10; c.stock=1; c.warranty=1; c.prepare(); expires.set(2); fixture.detectChanges();
    expect(c.name).toBe('Phone'); expect(c.confirmation()).toBe(true); c.create(); http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[3]}); http.expectOne(urls.resolve('categories')).flush(all); http.expectOne(urls.resolve('supplier/products')).flush({}, {status:400,statusText:'Bad Request'}); fixture.destroy(); http.verify();
  });
  it('loads the owned list with filters and pagination and discards stale responses', () => {
    const { fixture, http, urls, version } = setup(SupplierProductsComponent); const c = fixture.componentInstance as any;
    const first = http.expectOne(r => r.url === urls.resolve('supplier/products') && r.params.get('page') === '1'); c.search = 'phone'; c.sort = 'priceAsc'; c.availability = 'inStock'; c.load(2);
    const next = http.expectOne(r => r.url === urls.resolve('supplier/products') && r.params.get('page') === '2'); expect(next.request.params.get('search')).toBe('phone'); expect(next.request.params.get('sort')).toBe('priceAsc'); expect(next.request.params.get('availability')).toBe('inStock');
    next.flush({ items: [{ id: 7, categoryId: 3, name: 'Real item', price: 10, stockQuantity: 2, status: 1, moderationStatus: 1, createdAt: '2026-01-01' }], page: 2, pageSize: 20, totalCount: 21, totalPages: 2 }); first.flush({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Real item');
    version.set(2); fixture.detectChanges(); expect(fixture.nativeElement.textContent).not.toContain('Real item'); http.expectOne(r => r.url === urls.resolve('supplier/products')).flush({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }); http.verify(); fixture.destroy();
  });
  it('loads only the requested supplier product detail', () => {
    const { fixture, http, urls } = setup(SupplierProductDetailComponent); const req = http.expectOne(urls.resolve('supplier/products/7')); expect(req.request.method).toBe('GET'); req.flush({ id: 7, name: 'Owned product', description: 'Details', categoryId: 3, price: 10, stockQuantity: 2, warrantyDurationMonths: 12, status: 1, moderationStatus: 1, specifications: [] }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Owned product'); expect(fixture.nativeElement.textContent).toContain('Draft'); http.verify(); fixture.destroy();
  });
  it('restricts categories and creates one draft with exact DTO after confirmation', () => {
    const { fixture, http, urls } = setup(SupplierProductCreateComponent); const c = fixture.componentInstance as any; http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush(all); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Item'); expect(fixture.nativeElement.textContent).not.toContain('Other');
    c.name = 'Phone'; c.description = 'Description'; c.categoryId = 4; c.price = 10.25; c.stock = 2; c.warranty = 12; c.prepare(); expect(c.confirmation()).toBe(false); c.categoryId = 3; c.specs = 'Color: Blue'; c.prepare(); expect(c.confirmation()).toBe(true); c.create(); c.create(); http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush(all); const req = http.expectOne(urls.resolve('supplier/products')); expect(req.request.method).toBe('POST'); expect(req.request.body).toEqual({ name: 'Phone', description: 'Description', categoryId: 3, price: 10.25, stockQuantity: 2, warrantyDurationMonths: 12, specifications: [{ key: 'Color', value: 'Blue' }] });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true); req.flush({ id: 9, status: 1 }); expect(navigate).toHaveBeenCalledWith(['/supplier/products', 9], { state: { createdProductId: 9 } }); http.verify(); fixture.destroy();
  });
  it('does not create if assignment changes and reports server validation errors', () => {
    const { fixture, http, urls } = setup(SupplierProductCreateComponent); const c = fixture.componentInstance as any; http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush(all);
    c.name = 'Phone'; c.description = 'Description'; c.categoryId = 3; c.price = 10; c.stock = 0; c.warranty = 0; c.prepare(); c.create(); http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [] }); http.expectOne(urls.resolve('categories')).flush(all); http.expectNone(urls.resolve('supplier/products')); expect(c.error()).toContain('no longer assigned');
    c.prepare(); c.create(); http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush(all); http.expectOne(urls.resolve('supplier/products')).flush({}, { status: 400, statusText: 'Bad Request' }); expect(c.error()).toContain('rejected'); http.verify(); fixture.destroy();
  });
});

describe('supplier product session and errors', () => {
  it('ignores a create response after an account switch', () => {
    const { fixture, http, urls, version, approved } = setup(SupplierProductCreateComponent); const c = fixture.componentInstance as any;
    http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush(all);
    c.name = 'Phone'; c.description = 'Description'; c.categoryId = 3; c.price = 10; c.stock = 0; c.warranty = 0; c.prepare(); c.create(); http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush(all); const request = http.expectOne(urls.resolve('supplier/products'));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true); approved.set(false); version.set(2); fixture.detectChanges(); request.flush({ id: 99, status: 1 }); expect(navigate).not.toHaveBeenCalled(); expect(c.name).toBe(''); http.verify(); fixture.destroy();
  });
  it('handles a conflict without simulating a successful creation', () => {
    const { fixture, http, urls } = setup(SupplierProductCreateComponent); const c = fixture.componentInstance as any; http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush(all);
    c.name = 'Phone'; c.description = 'Description'; c.categoryId = 3; c.price = 10; c.stock = 0; c.warranty = 0; c.prepare(); c.create(); http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush(all); const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true); http.expectOne(urls.resolve('supplier/products')).flush({}, { status: 409, statusText: 'Conflict' }); expect(navigate).not.toHaveBeenCalled(); expect(c.error()).toContain('could not be created'); http.verify(); fixture.destroy();
  });
});
