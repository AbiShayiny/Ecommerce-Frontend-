import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { MOCK_PRODUCTS } from '../../../core/data/mock-data';
import { AuthService } from '../../../core/services/auth.service';
import { ProductQuickViewModalComponent } from './product-quick-view-modal';

describe('ProductQuickViewModalComponent', () => {
  beforeEach(async () => {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';

    await TestBed.configureTestingModule({
      imports: [ProductQuickViewModalComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('locks background scroll when open and restores it when closed or destroyed', () => {
    const fixture = TestBed.createComponent(ProductQuickViewModalComponent);
    fixture.componentRef.setInput('product', MOCK_PRODUCTS[0]);
    fixture.detectChanges();

    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');

    fixture.componentRef.setInput('product', null);
    fixture.detectChanges();

    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overflow).toBe('');

    fixture.componentRef.setInput('product', MOCK_PRODUCTS[0]);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('hidden');

    fixture.destroy();
    expect(document.body.style.overflow).toBe('');
  });

  it('displays all product details and action buttons cleanly even with a very long description', () => {
    const longProduct = {
      ...MOCK_PRODUCTS[0],
      shortDescription:
        'Ultra-long product description '.repeat(25) + 'with detailed hardware specifications.',
    };

    const fixture = TestBed.createComponent(ProductQuickViewModalComponent);
    fixture.componentRef.setInput('product', longProduct);
    fixture.componentRef.setInput('sponsored', true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const modal = el.querySelector('.qv-modal') as HTMLElement;
    expect(modal).toBeTruthy();
    expect(modal.textContent).toContain(longProduct.name);
    expect(modal.textContent).toContain(longProduct.brand);
    expect(modal.textContent).toContain(longProduct.sku);
    expect(modal.textContent).toContain(longProduct.supplierName);
    expect(modal.textContent).toContain('Add to Cart');
    expect(modal.textContent).toContain('Buy Now');
    expect(modal.textContent).toContain('View Details');
    expect(el.querySelector('.qv-close-btn')).toBeTruthy();
  });

  it('emits addToCart (keeping modal open with feedback), buyNow, closed, and navigates on View Details', () => {
    const router = TestBed.inject(Router);
    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'isBuyerSignedIn').mockReturnValue(true);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ProductQuickViewModalComponent);
    const addSpy = vi.fn();
    const buySpy = vi.fn();
    const closeSpy = vi.fn();
    fixture.componentInstance.addToCart.subscribe(addSpy);
    fixture.componentInstance.buyNow.subscribe(buySpy);
    fixture.componentInstance.closed.subscribe(closeSpy);

    fixture.componentRef.setInput('product', MOCK_PRODUCTS[0]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const buttons = Array.from(el.querySelectorAll('.qv-actions button.qv-btn')) as HTMLButtonElement[];
    buttons.find((b) => b.textContent?.includes('Add to Cart'))!.click();
    fixture.detectChanges();
    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).not.toHaveBeenCalled();
    expect(el.querySelector('.qv-feedback')?.textContent).toContain('Added 1 ×');

    buttons.find((b) => b.textContent?.includes('Buy Now'))!.click();
    expect(buySpy).toHaveBeenCalledTimes(1);

    (el.querySelector('.qv-view-details-btn') as HTMLButtonElement).click();
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith(['/products', MOCK_PRODUCTS[0].id]);
  });
});

