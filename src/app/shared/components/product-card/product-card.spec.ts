import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { PublicProductSummary } from '../../../core/api/public-products.service';
import { AuthService } from '../../../core/services/auth.service';
import { ProductCardComponent, productApiId } from './product-card';
import { BuyerCartStore } from '../../../core/services/buyer-cart.store';
import { SavedProductsStore } from '../../../core/services/saved-products.store';
import { Router } from '@angular/router';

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

  it('shows a placeholder when a product image fails', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', product); fixture.detectChanges();
    fixture.nativeElement.querySelector('.product-media img').dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.media-placeholder').textContent).toContain('Image unavailable');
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
  it('validates numeric and string API identifiers without coercing malformed values', () => {
    expect(productApiId(42)).toBe(42); expect(productApiId('42')).toBe(42);
    for (const id of ['', '0', '01', '1e2', '-1', ' 42', 0, 1.5, 2147483648]) expect(productApiId(id)).toBeNull();
  });

  it('uses validated IDs for cart, buy now and wishlist actions', () => {
    const add = vi.fn(), toggle = vi.fn();
    TestBed.overrideProvider(AuthService, { useValue: { isBuyerSignedIn: () => true, session: () => ({status:'authenticated'}) } });
    TestBed.overrideProvider(BuyerCartStore, { useValue: { busy: () => false, status: () => 'ready', cart: () => ({}), add } });
    TestBed.overrideProvider(SavedProductsStore, { useValue: { isSaved: () => false, toggle } });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProductCardComponent); fixture.componentRef.setInput('product', product); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.add-to-cart-btn') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('.wishlist-btn') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('.buy-now-btn') as HTMLButtonElement).click();
    expect(add).toHaveBeenCalledTimes(2); expect(add).toHaveBeenCalledWith(42, 1);
    expect(toggle).toHaveBeenCalledWith(42); expect(navigate).toHaveBeenCalledWith(['/cart']);
    fixture.componentRef.setInput('product', {...product, id: 0}); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.add-to-cart-btn') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('.wishlist-btn') as HTMLButtonElement).click();
    expect(add).toHaveBeenCalledTimes(2); expect(toggle).toHaveBeenCalledTimes(1);
  });

});
