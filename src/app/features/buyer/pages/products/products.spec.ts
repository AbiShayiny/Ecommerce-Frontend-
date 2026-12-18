import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from '../../../../core/api/api-auth.interceptor';
import { ApiUrl } from '../../../../core/api/api-url';
import { CatalogService } from '../../../../core/services/catalog.service';
import { ProductsComponent } from './products';

describe('public product catalogue', () => {
  let http: HttpTestingController;
  let urls: ApiUrl;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  const categories = [{ id: 1, code: 'electronics', name: 'Electronics', description: null, parentId: null, parentCategoryId: null, isActive: true }, { id: 17, code: 'phones', name: 'Phones', description: null, parentId: 1, parentCategoryId: 1, isActive: true }];
  const product = { id: 42, name: 'Actual product', categoryId: 17, price: 99, isInStock: true, warrantyDurationMonths: 12, createdAt: '2026-01-01T00:00:00Z', imageUrl: 'https://localhost:7279/api/products/42/images/8' };
  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({}));
    TestBed.configureTestingModule({ imports: [ProductsComponent], providers: [provideRouter([]), provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { paramMap: params } }] });
    http = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
  });
  afterEach(() => { for (const request of http.match(req => req.url === urls.resolve('products/brands'))) if (!request.cancelled) request.flush([]); http.verify({ ignoreCancelled: true }); });
  function setup() {
    const fixture = TestBed.createComponent(ProductsComponent); fixture.detectChanges();
    const categoriesRequest = http.expectOne(urls.resolve('categories')); categoriesRequest.flush(categories); fixture.detectChanges();
    return fixture;
  }
  const listRequest = () => http.expectOne(req => req.url === urls.resolve('products'));
  const page = (items = [product], current = 1, totalPages = 2) => ({ items, page: current, pageSize: 20, totalCount: items.length, totalPages });

  it('loads brands for each category and resets an unavailable selection', () => {
    const fixture = setup();
    listRequest().flush(page());

    http.expectOne(req =>
      req.url === urls.resolve('products/brands') &&
      !req.params.has('categoryId')
    ).flush(['ASUS', 'Samsung']);

    fixture.detectChanges();

    const brand = fixture.nativeElement.querySelector('#filter-brand') as HTMLSelectElement;
    brand.value = 'ASUS';
    brand.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const filtered = listRequest();
    expect(filtered.request.params.get('brand')).toBe('ASUS');
    filtered.flush(page());

    const category = fixture.nativeElement.querySelector('#filter-category') as HTMLSelectElement;
    category.value = 'phones';
    category.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    http.expectOne(req =>
      req.url === urls.resolve('products/brands') &&
      req.params.get('categoryId') === '17'
    ).flush(['Samsung']);

    fixture.detectChanges();
    expect(brand.value).toBe('');

    const requests = http.match(req => req.url === urls.resolve('products'));
    const current = requests.find(req => !req.cancelled);

    expect(current?.request.params.get('categoryId')).toBe('17');
    expect(current?.request.params.has('brand')).toBe(false);
    current?.flush(page());
  });

  it('renders real products for guests with their cover image and numeric detail link', () => {
    const fixture = setup();
    expect(fixture.nativeElement.textContent).toContain('Loading products');

    const req = listRequest();
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.params.has('minimumRating')).toBe(false);
    expect(fixture.nativeElement.querySelector('#filter-rating')).toBeNull();
    req.flush(page());
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Actual product');
    expect(fixture.debugElement.query(By.directive(ProductCardComponent)).componentInstance.product().id).toBe(42);
    expect(fixture.nativeElement.querySelector('.product-card img')?.getAttribute('src')).toBe('https://localhost:7279/api/products/42/images/8');
    expect(fixture.nativeElement.querySelector('.product-card .product-title').getAttribute('href')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Image unavailable');
  });
  it('uses the category ID from a category route and cancels stale results', () => {
    params.next(convertToParamMap({ slug: 'phones' }));
    const fixture = setup(); const first = listRequest(); expect(first.request.params.get('categoryId')).toBe('17');
    TestBed.inject(CatalogService).searchQuery.set('camera'); fixture.detectChanges();
    expect(first.cancelled).toBe(true); const next = listRequest(); expect(next.request.params.get('search')).toBe('camera');
    next.flush(page([{ ...product, name: 'Camera' }])); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Camera');
  });
  it('renders supported active chips and maps preset price ranges to API parameters', () => {
    const fixture = setup(); const first = listRequest();
    expect(fixture.nativeElement.querySelector('.active-chips-bar')).toBeNull();
    const price = fixture.nativeElement.querySelector('#filter-price') as HTMLSelectElement;
    price.value = 'under-100k'; price.dispatchEvent(new Event('change')); fixture.detectChanges();
    expect(first.cancelled).toBe(true);
    const filtered = listRequest(); expect(filtered.request.params.get('maxPrice')).toBe('99999.99'); expect(filtered.request.params.get('minPrice')).toBeNull(); filtered.flush(page()); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.active-chips-bar')?.textContent).toContain('Under LKR 100,000');
    price.value = 'above-300k'; price.dispatchEvent(new Event('change')); fixture.detectChanges();
    const above = listRequest(); expect(above.request.params.get('minPrice')).toBe('300000.01'); above.flush(page());
  });
  it('ignores a response arriving after search changes but before the next render', () => {
    const fixture = setup(); const first = listRequest();
    TestBed.inject(CatalogService).searchQuery.set('camera');
    first.flush(page([{ ...product, name: 'Stale product' }])); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Stale product');
    listRequest().flush(page([{ ...product, name: 'Current product' }])); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Current product');
  });
  it('submits price filters, sort and pagination using supported parameters', async () => {
    const fixture = setup(); listRequest().flush(page()); fixture.detectChanges(); await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const min = el.querySelector('#min-price') as HTMLInputElement, max = el.querySelector('#max-price') as HTMLInputElement;
    min.value = '10'; min.dispatchEvent(new Event('input')); max.value = '100'; max.dispatchEvent(new Event('input'));
    fixture.detectChanges(); (el.querySelector('form.filter-group') as HTMLFormElement).dispatchEvent(new Event('submit')); fixture.detectChanges();
    const filtered = listRequest(); expect(filtered.request.params.get('minPrice')).toBe('10'); expect(filtered.request.params.get('maxPrice')).toBe('100'); filtered.flush(page()); fixture.detectChanges();
    const sort = el.querySelector('#sort-select') as HTMLSelectElement; sort.value = 'priceDesc'; sort.dispatchEvent(new Event('change')); fixture.detectChanges();
    const sorted = listRequest(); expect(sorted.request.params.get('sort')).toBe('priceDesc'); sorted.flush(page()); fixture.detectChanges();
    (el.querySelector('nav[aria-label="Product pages"] button:last-child') as HTMLButtonElement).click(); fixture.detectChanges();
    const second = listRequest(); expect(second.request.params.get('page')).toBe('2'); second.flush(page([product], 2));
  });
  it('shows empty results and a retryable error', () => {
    const fixture = setup(); listRequest().flush(page([], 1, 0)); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No products match');
    TestBed.inject(CatalogService).searchQuery.set('offline'); fixture.detectChanges();
    listRequest().flush({}, { status: 503, statusText: 'Unavailable' }); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('unavailable');
    fixture.nativeElement.querySelector('[role="alert"] button').click(); fixture.detectChanges(); listRequest().flush(page());
  });
  it('rejects an invalid price range without sending a request and cancels an in-flight read', async () => {
    const fixture = setup(); const pending = listRequest(); await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const min = el.querySelector('#min-price') as HTMLInputElement, max = el.querySelector('#max-price') as HTMLInputElement;
    min.value = '200'; min.dispatchEvent(new Event('input')); max.value = '100'; max.dispatchEvent(new Event('input')); fixture.detectChanges();
    (el.querySelector('form.filter-group') as HTMLFormElement).dispatchEvent(new Event('submit')); fixture.detectChanges();
    expect(pending.cancelled).toBe(true);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('minimum must not exceed maximum');
    http.expectNone(req => req.url === urls.resolve('products'));
  });
  it('does not attach an authenticated user bearer token to public product reads', () => {
    TestBed.inject(ApiAccessToken).set('synthetic'); const fixture = setup();
    const req = listRequest(); expect(req.request.headers.has('Authorization')).toBe(false); expect(req.request.withCredentials).toBe(false); req.flush(page()); fixture.detectChanges();
  });
});
