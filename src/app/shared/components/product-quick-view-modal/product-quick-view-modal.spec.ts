import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { ApiUrl } from '../../../core/api/api-url';
import { PublicProductSummary } from '../../../core/api/public-products.service';
import { ProductQuickViewModalComponent } from './product-quick-view-modal';

describe('ProductQuickViewModalComponent', () => {
  const summary: PublicProductSummary = { id: 42, name: 'Backend product', categoryId: 17, price: 100, isInStock: true, warrantyDurationMonths: 12, createdAt: '2026-01-01T00:00:00Z', imageUrl: 'https://localhost:7279/api/products/42/images/8' };
  const detail = { ...summary, description: 'Live product description', category: { id: 17, code: 'phones', name: 'Phones' }, supplier: { businessName: 'Approved supplier' }, specifications: [{ key: 'Memory', value: '8 GB' }], images: [{ id: 8, imageUrl: 'https://localhost:7279/api/products/42/images/8', displayOrder: 0, isCoverImage: true }] };
  let http: HttpTestingController;
  let urls: ApiUrl;

  beforeEach(() => { TestBed.configureTestingModule({ imports: [ProductQuickViewModalComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }); http = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl); });
  afterEach(() => http.verify({ ignoreCancelled: true }));

  it('loads current product detail data and hides unsupported legacy metadata', () => {
    const fixture = TestBed.createComponent(ProductQuickViewModalComponent);
    fixture.componentRef.setInput('product', summary);
    fixture.detectChanges();
    http.expectOne(urls.resolve('products/42')).flush(detail);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.qv-modal')).toBeTruthy();
    expect(el.textContent).toContain('Backend product');
    expect(el.textContent).toContain('Phones');
    expect(el.textContent).toContain('Approved supplier');
    expect(el.textContent).toContain('Memory');
    expect(el.textContent).not.toContain('No ratings yet');
    expect(el.textContent).not.toContain('Discount');
  });

  it('closes and navigates to the API-backed product detail route', async () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProductQuickViewModalComponent);
    fixture.componentRef.setInput('product', summary);
    fixture.detectChanges();
    http.expectOne(urls.resolve('products/42')).flush(detail);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.qv-view-details-btn') as HTMLButtonElement).click();
    expect(navigate).toHaveBeenCalledWith(['/products', 42]);
  });

  it('shows a fallback for a failed thumbnail without hiding other images', () => {
    const fixture = TestBed.createComponent(ProductQuickViewModalComponent);
    fixture.componentRef.setInput('product', summary); fixture.detectChanges();
    http.expectOne(urls.resolve('products/42')).flush({ ...detail, images: [...detail.images, {id:9,imageUrl:null,displayOrder:1,isCoverImage:false}] });
    fixture.detectChanges();
    const thumbs = fixture.nativeElement.querySelectorAll('.qv-thumb-btn');
    thumbs[0].querySelector('img').dispatchEvent(new Event('error')); fixture.detectChanges();
    expect(thumbs[0].textContent).toContain('Image unavailable');
    expect(thumbs[1].querySelector('img')).toBeTruthy();
  });
});
