import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthService } from '../../../../core/services/auth.service';
import { BuyerCartStore } from '../../../../core/services/buyer-cart.store';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { PublicReviewsService } from '../../../../core/api/public-reviews.service';
import { describe, expect, it, vi } from 'vitest';
import { PublicProductDetail, PublicProductsService } from '../../../../core/api/public-products.service';
import { PublicProductDetailComponent } from './public-product-detail';
import { BUYER_ROUTES } from '../../buyer.routes';

const product = (id: number): PublicProductDetail => ({ id, name: `Product ${id}`, description: 'Description', categoryId: 3, category: { id: 3, code: 'phones', name: 'Phones' }, price: 42, isInStock: true, warrantyDurationMonths: 12, createdAt: '2026-01-01T00:00:00Z', supplier: { businessName: 'Example' }, specifications: [], images: [{ id: 8, imageUrl: '/api/products/2/images/8', displayOrder: 0, isCoverImage: true }] });
function setup() {
  const params = new BehaviorSubject(convertToParamMap({ id: '1' }));
  const requests = new Map<number, Subject<PublicProductDetail>>();
  const api = { detail: vi.fn((id: number) => { const value = new Subject<PublicProductDetail>(); requests.set(id, value); return value; }), imageUrl: vi.fn((id: number, image: number) => `/api/products/${id}/images/${image}`) };
  TestBed.configureTestingModule({ imports: [PublicProductDetailComponent], providers: [{ provide: PublicReviewsService, useValue: { list: () => of({ items: [], page: 1, pageSize: 20, totalReviewCount: 0, totalPages: 0, averageRating: null }) } }, provideRouter([]), { provide: ActivatedRoute, useValue: { paramMap: params } }, { provide: PublicProductsService, useValue: api }] });
  const fixture = TestBed.createComponent(PublicProductDetailComponent); fixture.detectChanges();
  return { params, requests, api, fixture };
}
describe('public product detail', () => {
  it('uses the public component for all product detail route identifiers', () => {
    const routes = BUYER_ROUTES.filter(route => route.path === 'products/:id');
    expect(routes).toHaveLength(1); expect(routes[0].component).toBe(PublicProductDetailComponent);
  });
  it('uses real IDs, ignores stale results and displays an image fallback', () => {
    const { params, requests, api, fixture } = setup();
    expect(fixture.nativeElement.textContent).toContain('Loading product');
    params.next(convertToParamMap({ id: '2' }));
    requests.get(1)!.next(product(1)); requests.get(2)!.next(product(2)); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Product 2');
    expect(fixture.nativeElement.textContent).not.toContain('Product 1');
    expect(api.imageUrl).toHaveBeenCalledWith(2, 8);
    fixture.nativeElement.querySelector('.main-image img').dispatchEvent(new Event('error')); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Product image unavailable');
  });
  it('distinguishes a missing product from a failed request', () => {
    const { params, requests, fixture } = setup();
    requests.get(1)!.error(new HttpErrorResponse({ status: 404 })); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Product not found');
    params.next(convertToParamMap({ id: '2' })); requests.get(2)!.error(new HttpErrorResponse({ status: 503 })); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Product details are unavailable');
    fixture.nativeElement.querySelector('[role="alert"] button').click();
    requests.get(2)!.next(product(2)); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Product 2');
  });
  it.each(['prod-legacy', '0', '-1', '2147483648', '1.5'])('rejects legacy or invalid identifier %s without an API request', raw => {
    const { params, api, fixture } = setup(); api.detail.mockClear();
    params.next(convertToParamMap({ id: raw })); fixture.detectChanges();
    expect(api.detail).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Product not found');
  });
});

it('adds the displayed public product to the authenticated cart', () => {
  const params=new BehaviorSubject(convertToParamMap({id:'2'})), response=new Subject<PublicProductDetail>(); const cart={status:signal('ready'),busy:signal(false),cart:signal({items:[],totalQuantity:0}),error:signal(''),message:signal(''),add:vi.fn(),load:vi.fn()};
  TestBed.configureTestingModule({imports:[PublicProductDetailComponent],providers:[{ provide: PublicReviewsService, useValue: { list: () => of({ items: [], page: 1, pageSize: 20, totalReviewCount: 0, totalPages: 0, averageRating: null }) } }, provideRouter([]),{provide:ActivatedRoute,useValue:{paramMap:params}},{provide:PublicProductsService,useValue:{detail:()=>response,imageUrl:()=>'/image'}},{provide:AuthService,useValue:{isBuyerSignedIn:()=>true}},{provide:BuyerCartStore,useValue:cart}]});
  const fixture=TestBed.createComponent(PublicProductDetailComponent); fixture.detectChanges(); response.next(product(2)); fixture.detectChanges(); const button=Array.from(fixture.nativeElement.querySelectorAll('button')).find((element:any)=>element.textContent.trim()==='Add to cart') as HTMLButtonElement; expect(button).toBeTruthy(); button.click(); expect(cart.add).toHaveBeenCalledWith(2,1); fixture.destroy();
});

it('loads reviews for the displayed product and renders the backend response', () => {
  const params = new BehaviorSubject(convertToParamMap({ id: '9' }));
  const detail = new Subject<PublicProductDetail>();
  const reviews = new Subject<import('../../../../core/api/public-reviews.service').PublicReviewsPage>();
  const api = { list: vi.fn(() => reviews) };
  TestBed.configureTestingModule({ imports: [PublicProductDetailComponent], providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { paramMap: params } }, { provide: PublicProductsService, useValue: { detail: () => detail, imageUrl: () => '/image' } }, { provide: PublicReviewsService, useValue: api }] });
  const fixture = TestBed.createComponent(PublicProductDetailComponent); fixture.detectChanges();
  expect(api.list).not.toHaveBeenCalled(); detail.next(product(9)); fixture.detectChanges(); expect(api.list).toHaveBeenCalledWith(9, 1);
  reviews.next({ items: [{ id: '2', rating: 5, comment: 'Synthetic comment', reviewerDisplayName: 'Anonymous', createdAtUtc: '2026-01-01T00:00:00Z' }], page: 1, pageSize: 20, totalReviewCount: 1, totalPages: 1, averageRating: 5 }); fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('Synthetic comment'); expect(fixture.nativeElement.textContent).toContain('5 / 5'); fixture.destroy();
});

it('rejects a product response whose ID does not match the route before loading reviews', () => {
  const {requests,fixture} = setup(); requests.get(1)!.next(product(2)); fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('Product details are unavailable');
  expect(fixture.nativeElement.querySelector('app-public-reviews')).toBeNull(); fixture.destroy();
});
