import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from './api-auth.interceptor';
import { ApiUrl } from './api-url';
import { PublicProductsService } from './public-products.service';

describe('public product transport', () => {
  let api: PublicProductsService;
  let http: HttpTestingController;
  let urls: ApiUrl;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting()] });
    api = TestBed.inject(PublicProductsService); http = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
  });
  afterEach(() => http.verify());
  it('sends only supported list parameters without bearer credentials for an authenticated browser', () => {
    TestBed.inject(ApiAccessToken).set('synthetic');
    let page: unknown;
    api.list({ page: 2, pageSize: 20, categoryId: 3, minPrice: 0, maxPrice: 100, search: 'phone', sort: 'priceAsc' }).subscribe(value => page = value);
    const req = http.expectOne(r => r.url === urls.resolve('products'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['categoryId', 'maxPrice', 'minPrice', 'page', 'pageSize', 'search', 'sort']);
    expect(req.request.params.get('minPrice')).toBe('0'); expect(req.request.params.get('search')).toBe('phone');
    expect(req.request.headers.has('Authorization')).toBe(false); expect(req.request.withCredentials).toBe(false);
    const result = { items: [], page: 2, pageSize: 20, totalCount: 0, totalPages: 0 };
    req.flush(result); expect(page).toEqual(result);
  });
  it('retrieves detail, propagates missing products and constructs only backend image URLs', () => {
    let status = 0;
    api.detail(42).subscribe({ error: e => status = e.status });
    const req = http.expectOne(urls.resolve('products/42'));
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({}, { status: 404, statusText: 'Not Found' }); expect(status).toBe(404);
    expect(api.imageUrl(42, 7)).toBe(urls.resolve('products/42/images/7'));
    expect(() => api.imageUrl(42, -1)).toThrow(); expect(() => api.detail(0)).toThrow();
    expect(() => api.detail(2147483648)).toThrow(); expect(() => api.imageUrl(42, 2147483648)).toThrow();
  });
});
