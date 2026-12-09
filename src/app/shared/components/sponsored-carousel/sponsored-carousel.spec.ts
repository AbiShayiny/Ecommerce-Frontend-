import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { vi } from 'vitest';
import { ProductDetailComponent } from '../../../features/buyer/pages/product-detail/product-detail';
import { SponsoredPromotionService } from '../../../core/services/sponsored-promotion.service';
import { SponsoredCarouselComponent } from './sponsored-carousel';

@Component({
  standalone: true,
  imports: [SponsoredCarouselComponent, RouterOutlet],
  template: '<app-sponsored-carousel /><router-outlet />',
})
class CarouselRouterHostComponent {}

describe('SponsoredCarouselComponent (Unified Arc Gallery Cards)', () => {
  let sponsoredService: SponsoredPromotionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SponsoredCarouselComponent, CarouselRouterHostComponent],
      providers: [provideRouter([{ path: 'products/:id', component: ProductDetailComponent }])],
    }).compileComponents();

    sponsoredService = TestBed.inject(SponsoredPromotionService);
  });

  it('renders one complete unified card per sponsored product without a separate active-bar', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.active-bar')).toBeNull();
    expect(el.querySelector('canvas.arc-canvas')).toBeTruthy();

    const activeItems = sponsoredService.activeSponsoredItems();
    const cards = Array.from(el.querySelectorAll('.arc-card-unit')) as HTMLElement[];
    expect(cards.length).toBe(activeItems.length);

    cards.forEach((card, i) => {
      expect(card.querySelector('.arc-card-media img')).toBeTruthy();
      expect(card.querySelector('.sponsored-tag')?.textContent?.trim()).toBe('Sponsored');
      expect(card.querySelector('.arc-card-title')?.textContent?.trim()).toBe(
        activeItems[i].product.name,
      );
      expect(card.querySelector('.arc-card-price')?.textContent).toContain('LKR');
      expect(card.querySelector('.arc-btn-qv')?.textContent?.trim()).toBe('Quick View');
      expect(card.querySelector('.add-to-cart-btn')?.getAttribute('title')).toBe('Add to Cart');
      expect(card.querySelector('.bid-btn')?.textContent?.trim()).toBe('Bid');
      expect(card.querySelector('.buy-now-btn')?.textContent?.trim()).toBe('Buy Now');
    });

    const activeCard = el.querySelector('.arc-card-unit.is-active') as HTMLElement;
    expect(activeCard).toBeTruthy();
    expect(activeCard.style.transform).toContain('scale(1.06)');
    expect(activeCard.style.transform).toContain('rotateY(0deg)');
  });

  it('navigates Next, Previous, wheel, and keyboard arrows while updating centered card transforms', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const shell = el.querySelector('.glass-shell') as HTMLElement;
    const stage = el.querySelector('.arc-stage') as HTMLElement;
    const prevBtn = el.querySelector('button.nav-prev-btn') as HTMLButtonElement;
    const nextBtn = el.querySelector('button.nav-next-btn') as HTMLButtonElement;

    nextBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.dot-btn.active')?.getAttribute('aria-label')).toContain('2');

    prevBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.dot-btn.active')?.getAttribute('aria-label')).toContain('1');

    shell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();
    expect(el.querySelector('.dot-btn.active')?.getAttribute('aria-label')).toContain('2');

    stage.dispatchEvent(new WheelEvent('wheel', { deltaX: -260, cancelable: true }));
    fixture.detectChanges();
    expect(el.querySelector('.dot-btn.active')?.getAttribute('aria-label')).toContain('1');
  });

  it('triggers Add to Cart, Buy Now, and Quick View directly from each unified card', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const activeItem = sponsoredService.activeSponsoredItems()[0];
    const activeCard = el.querySelector('.arc-card-unit.is-active') as HTMLElement;

    const addSpy = vi.fn();
    const buySpy = vi.fn();
    fixture.componentInstance.addToCart.subscribe(addSpy);
    fixture.componentInstance.buyNow.subscribe(buySpy);

    (activeCard.querySelector('.add-to-cart-btn') as HTMLButtonElement).click();
    (activeCard.querySelector('.buy-now-btn') as HTMLButtonElement).click();
    expect(addSpy).toHaveBeenCalledWith({ product: activeItem.product, quantity: 1 });
    expect(buySpy).toHaveBeenCalledWith({ product: activeItem.product, quantity: 1 });
    expect(el.querySelector('app-product-quick-view-modal .qv-modal')).toBeNull();

    (activeCard.querySelector('.arc-btn-qv') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-product-quick-view-modal .qv-modal')).toBeTruthy();

    (el.querySelector('.qv-close-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-product-quick-view-modal .qv-modal')).toBeNull();
  });

  it('navigates to /products/:id when clicking the active card or its title', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(CarouselRouterHostComponent);
    fixture.detectChanges();

    const activeItem = sponsoredService.activeSponsoredItems()[0];
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.arc-card-unit.is-active') as HTMLElement).click();

    await vi.waitFor(() => {
      expect(router.url).toBe(`/products/${activeItem.product.id}`);
    });
    fixture.detectChanges();
    expect(el.querySelector('app-product-detail h1')?.textContent?.trim()).toBe(
      activeItem.product.name,
    );
  });

  it('respects prefers-reduced-motion and hides empty state cleanly', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = (() =>
      ({
        matches: true,
        media: '(prefers-reduced-motion: reduce)',
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList) as typeof window.matchMedia;

    try {
      const fixture = TestBed.createComponent(SponsoredCarouselComponent);
      fixture.detectChanges();
      const shell = (fixture.nativeElement as HTMLElement).querySelector('.glass-shell') as HTMLElement;
      expect(shell.classList.contains('is-paused')).toBe(true);

      sponsoredService.promotions.set([]);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector('.sponsored-showcase')).toBeNull();
      expect((fixture.nativeElement as HTMLElement).querySelector('.sponsored-empty-section')).toBeTruthy();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
