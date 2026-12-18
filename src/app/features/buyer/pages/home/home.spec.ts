
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { BuyerCartStore } from '../../../../core/services/buyer-cart.store';
import { HomeComponent } from './home';

describe('home landing page', () => {
  let http: HttpTestingController;
  let urls: ApiUrl;

  const category = {
    id: 17,
    code: 'phones',
    name: 'Smartphones',
    description: null,
    parentId: 1,
    parentCategoryId: 1,
    isActive: true,
  };

  const item = {
    id: 42,
    name: 'Galaxy S25 Pro 5G (256GB)',
    imageUrl: null,
    categoryId: 17,
    price: 312000,
    isInStock: true,
    averageRating: 4.8,
    reviewCount: 41,
    warrantyDurationMonths: 12,
    createdAt: '2026-01-01T00:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

  });

  afterEach(() => TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true }));

  it('renders landing sections with backend products and Quick View details', () => {
    http = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Upgrade Your Tech');
    expect(el.textContent).toContain('Loading products');

    http.expectOne(urls.resolve('categories')).flush([category]);

    const products = http.expectOne(
      (req) => req.url === urls.resolve('products'),
    );

    expect(products.request.params.get('pageSize')).toBe('8');
    expect(products.request.params.get('sort')).toBe('newest');

    products.flush({
      items: [item],
      page: 1,
      pageSize: 8,
      totalCount: 1,
      totalPages: 1,
    });

    fixture.detectChanges();

    expect(el.querySelector('app-sponsored-carousel')).toBeNull();
    expect(el.textContent).not.toContain('Sponsored');
    expect(el.querySelector('.branches-grid')).toBeNull();
    expect(el.textContent).toContain('Galaxy S25 Pro 5G (256GB)');
    expect(el.textContent).toContain('Smartphones');
    expect(el.querySelector('a[href="/products/42"]')).toBeTruthy();

    // Quick View loads the actual product details.
    const qvBtn = el.querySelector('.showcase-qv-link') as HTMLButtonElement;

    expect(qvBtn).toBeTruthy();

    qvBtn.click();
    fixture.detectChanges();

    expect(
      el.querySelector('app-product-quick-view-modal .qv-modal'),
    ).toBeTruthy();

    http.expectOne(urls.resolve('products/42')).flush({
      ...item,
      description: 'Flagship 5G smartphone with titanium frame.',
      category: {
        id: 17,
        code: 'phones',
        name: 'Smartphones',
      },
      supplier: {
        businessName: 'NovaTech Digital',
      },
      specifications: [{ key: 'Storage', value: '256GB' }],
      images: [],
    });

    fixture.detectChanges();

    expect(el.textContent).toContain('NovaTech Digital');
    expect(el.textContent).toContain('256GB');

    // Guest Add to Cart opens the sign-in modal.
    const auth = TestBed.inject(AuthService);
    const cartButton = el.querySelector(
      '.showcase-btn-cart-icon',
    ) as HTMLButtonElement;

    expect(cartButton).toBeTruthy();

    cartButton.click();
    fixture.detectChanges();

    expect(auth.googleModalOpen()).toBe(true);
  });

  it('renders empty results and retries product errors independently', () => {
    http = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    http.expectOne(urls.resolve('categories')).flush([]);

    http
      .expectOne((req) => req.url === urls.resolve('products'))
      .flush({}, { status: 503, statusText: 'Unavailable' });

    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Products are unavailable');

    const retryButton = el.querySelector(
      '[role="alert"] button',
    ) as HTMLButtonElement;

    expect(retryButton).toBeTruthy();

    retryButton.click();

    http
      .expectOne((req) => req.url === urls.resolve('products'))
      .flush({
        items: [],
        page: 1,
        pageSize: 8,
        totalCount: 0,
        totalPages: 0,
      });

    fixture.detectChanges();

    expect(el.textContent).toContain('No products are available');
  });

  it('shows cart success only after the cart mutation succeeds', () => {
    const busy = signal(false), message = signal(''), error = signal('');
    const cart = { busy, message, error, status: signal('ready'), cart: signal({ items: [] }),
      add: vi.fn(() => { busy.set(true); message.set(''); error.set(''); }), load: vi.fn() };
    TestBed.overrideProvider(BuyerCartStore, { useValue: cart });
    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'isBuyerSignedIn').mockReturnValue(true);
    http = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    http.expectOne(urls.resolve('categories')).flush([category]);
    http.expectOne(r => r.url === urls.resolve('products')).flush({items:[item],page:1,pageSize:8,totalCount:1,totalPages:1});
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.showcase-btn-cart-icon') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(cart.add).toHaveBeenCalledWith(42, 1);
    expect(fixture.nativeElement.textContent).not.toContain('Added 1');
    message.set('Product added to cart.'); busy.set(false); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Added 1');
    (fixture.nativeElement.querySelector('.showcase-btn-cart-icon') as HTMLButtonElement).click();
    fixture.detectChanges();
    error.set('The cart result could not be confirmed.'); busy.set(false); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.toast-banner').textContent).toContain('could not be confirmed');
    expect(fixture.nativeElement.querySelector('.toast-banner').textContent).not.toContain('Added 1');
    fixture.destroy();
  });

  it('replaces a failed catalogue image with the existing placeholder', () => {
    http = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
    const fixture = TestBed.createComponent(HomeComponent); fixture.detectChanges();
    http.expectOne(urls.resolve('categories')).flush([category]);
    http.expectOne(r => r.url === urls.resolve('products')).flush({items:[{...item,imageUrl:'products/42/images/7'}],page:1,pageSize:8,totalCount:1,totalPages:1});
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('.showcase-media img') as HTMLImageElement;
    image.dispatchEvent(new Event('error')); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.showcase-media').textContent).toContain('Image unavailable');
    fixture.destroy();
  });
});
