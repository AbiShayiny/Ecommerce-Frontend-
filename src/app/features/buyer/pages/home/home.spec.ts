import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CartActionComponent } from '../../../../shared/components/cart-action/cart-action';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { HomeComponent } from './home';

describe('home public catalogue', () => {
  let http: HttpTestingController;
  let urls: ApiUrl;
  const category = { id: 17, code: 'phones', name: 'Phones', description: null, parentId: 1, parentCategoryId: 1, isActive: true };
  const item = { id: 42, name: 'Backend product', categoryId: 17, price: 100, isInStock: true, warrantyDurationMonths: 12, createdAt: '2026-01-01T00:00:00Z', imageUrl: 'https://localhost:7279/api/products/42/images/8' };
  beforeEach(() => { TestBed.configureTestingModule({ imports: [HomeComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }); http = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl); });
  afterEach(() => http.verify({ ignoreCancelled: true }));
  it('renders backend categories and bounded products with real navigation', () => {
    const fixture = TestBed.createComponent(HomeComponent); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading categories');
    http.expectOne(urls.resolve('categories')).flush([category]);
    const products = http.expectOne(req => req.url === urls.resolve('products'));
    expect(products.request.params.get('pageSize')).toBe('8'); expect(products.request.params.get('sort')).toBe('newest');
    products.flush({ items: [item], page: 1, pageSize: 8, totalCount: 1, totalPages: 1 }); fixture.detectChanges();
    http.expectOne(urls.resolve('promotions/public')).flush([]); fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Backend product'); expect(el.textContent).toContain('Phones');
    expect(fixture.debugElement.query(By.directive(CartActionComponent)).componentInstance.productId()).toBe(42);
    expect(el.querySelector('a[href="/products/42"]')).toBeTruthy(); expect(el.querySelector('a[href="/categories/phones"]')).toBeTruthy();
    expect(el.querySelector('.showcase-media img')?.getAttribute('src')).toBe('https://localhost:7279/api/products/42/images/8'); expect(el.textContent).not.toContain('Image unavailable'); expect(el.textContent).toContain('Sponsored promotions are not yet available');
    expect(el.querySelector('#hero-heading')?.textContent).toContain('Upgrade Your Tech'); expect(el.querySelector('#why-bidlify-heading')).toBeTruthy(); expect(el.querySelector('#click-collect-heading')).toBeTruthy(); expect(el.querySelector('.hero-stats')?.textContent).toContain('1');
  });
  it('renders empty results and retries errors independently', () => {
    const fixture = TestBed.createComponent(HomeComponent); fixture.detectChanges();
    http.expectOne(urls.resolve('promotions/public')).flush([]);
    http.expectOne(urls.resolve('categories')).flush([]);
    http.expectOne(req => req.url === urls.resolve('products')).flush({}, { status: 503, statusText: 'Unavailable' }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No categories are available');
    expect(fixture.nativeElement.textContent).toContain('Products are unavailable');
    fixture.nativeElement.querySelector('[role="alert"] button').click();
    http.expectOne(req => req.url === urls.resolve('products')).flush({ items: [], page: 1, pageSize: 8, totalCount: 0, totalPages: 0 }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No products are available');
  });
});
