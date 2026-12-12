import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { PublicProductSummary } from '../../../core/api/public-products.service';
import { AuthService } from '../../../core/services/auth.service';
import { ProductCardComponent } from './product-card';

describe('ProductCardComponent', () => {
  const product: PublicProductSummary = {
    id: 42,
    name: 'Backend product',
    categoryId: 17,
    price: 389000,
    isInStock: true,
    warrantyDurationMonths: 12,
    createdAt: '2026-01-01T00:00:00Z',
    imageUrl: 'https://localhost:7279/api/products/42/images/8',
  };

  beforeEach(() => TestBed.configureTestingModule({ imports: [ProductCardComponent], providers: [provideRouter([])] }).compileComponents());

  it('renders live API fields and preserves the original card structure', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', product);
    fixture.componentRef.setInput('categoryName', 'Phones');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.product-media img')?.getAttribute('src')).toBe(product.imageUrl);
    expect(el.querySelector('.product-title')?.textContent?.trim()).toBe(product.name);
    expect(el.querySelector('.price')?.textContent).toContain('389,000.00');
    expect(el.textContent).toContain('Phones');
    expect(el.textContent).toContain('Warranty 12 months');
    expect(el.querySelector('.rating-placeholder')?.textContent).toContain('Ratings unavailable');
    expect(el.querySelector('.old-price')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('emits quick-view selection without navigating away', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', product);
    fixture.componentRef.setInput('quickViewMode', true);
    fixture.detectChanges();
    const selected = vi.fn();
    fixture.componentInstance.cardSelect.subscribe(selected);
    (fixture.nativeElement.querySelector('.product-title') as HTMLAnchorElement).click();
    expect(selected).toHaveBeenCalledWith(product);
  });

  it('does not bypass buyer authentication for Buy Now', () => {
    const auth = TestBed.inject(AuthService);
    const signIn = vi.spyOn(auth, 'openGoogleSignIn');
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', product);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.buy-now-btn') as HTMLButtonElement).click();
    expect(signIn).toHaveBeenCalled();
  });
});
