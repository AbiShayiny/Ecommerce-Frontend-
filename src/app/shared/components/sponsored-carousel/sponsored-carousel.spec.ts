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

describe('SponsoredCarouselComponent', () => {
  let sponsoredService: SponsoredPromotionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SponsoredCarouselComponent, CarouselRouterHostComponent],
      providers: [provideRouter([{ path: 'products/:id', component: ProductDetailComponent }])],
    }).compileComponents();

    sponsoredService = TestBed.inject(SponsoredPromotionService);
  });

  it('renders Featured Sponsored Products with 3D layered slots and visible Sponsored badges', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#sponsored-heading')?.textContent).toContain(
      'Featured Sponsored Products',
    );
    expect(el.querySelector('.sponsored-pill')?.textContent?.trim()).toBe('Sponsored');

    const slides = el.querySelectorAll('.carousel-3d-slide');
    expect(slides.length).toBeGreaterThanOrEqual(sponsoredService.activeSponsoredItems().length);

    const centerSlide = el.querySelector('.carousel-3d-slide.is-center') as HTMLElement;
    expect(centerSlide).toBeTruthy();
    expect(centerSlide.style.transform).toContain('scale(1.04');
    expect(centerSlide.style.transform).not.toContain('translateZ(-');
    expect(Number(centerSlide.style.opacity)).toBe(1);

    const cards = el.querySelectorAll('app-product-card');
    cards.forEach((card) => {
      expect(card.querySelector('.sponsored-tag')?.textContent?.trim()).toBe('Sponsored');
      expect(card.querySelector('.product-card.is-landscape')).toBeTruthy();
    });
  });

  it('pauses automatic scrolling on mouseenter and resumes on mouseleave without resetting position', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const shell = el.querySelector('.glass-shell') as HTMLElement;
    const nextBtn = el.querySelector('button.nav-next-btn') as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();
    const activeBeforeHover = el.querySelector('.dot-btn.active')?.getAttribute('aria-label');

    expect(shell.classList.contains('is-paused')).toBe(false);

    shell.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(shell.classList.contains('is-paused')).toBe(true);

    shell.dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(shell.classList.contains('is-paused')).toBe(false);
    expect(el.querySelector('.dot-btn.active')?.getAttribute('aria-label')).toBe(activeBeforeHover);
  });

  it('opens Quick View with the correct product when clicking anywhere on a card body and does not open when clicking Add to Cart', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const addBtn = el.querySelector('app-product-card .add-to-cart-btn') as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('app-product-quick-view-modal .qv-modal')).toBeNull();

    const cards = Array.from(el.querySelectorAll('app-product-card')) as HTMLElement[];
    const secondCard = cards[1];
    const expectedTitle = secondCard.querySelector('.product-title')?.textContent?.trim();
    (secondCard.querySelector('.product-card') as HTMLElement).click();
    fixture.detectChanges();

    const modal = el.querySelector('app-product-quick-view-modal .qv-modal');
    expect(modal).toBeTruthy();
    expect(modal?.querySelector('h2')?.textContent?.trim()).toBe(expectedTitle);
    expect(modal?.textContent).toContain('View Details');
    expect(modal?.textContent).toContain('Model:');

    (el.querySelector('.qv-close-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-product-quick-view-modal .qv-modal')).toBeNull();
  });

  it('navigates to /products/:id and closes Quick View when View Details is clicked', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(CarouselRouterHostComponent);
    fixture.detectChanges();

    const items = sponsoredService.activeSponsoredItems();
    const targetItem = items[1] ?? items[0];

    const el = fixture.nativeElement as HTMLElement;
    const cards = Array.from(el.querySelectorAll('app-product-card')) as HTMLElement[];
    const targetCard = cards.find(
      (c) => c.querySelector('.product-title')?.textContent?.trim() === targetItem.product.name,
    )!;
    (targetCard.querySelector('.product-card') as HTMLElement).click();
    fixture.detectChanges();

    const viewDetailsBtn = el.querySelector('.qv-view-details-btn') as HTMLButtonElement;
    expect(viewDetailsBtn).toBeTruthy();
    viewDetailsBtn.click();

    await vi.waitFor(() => {
      expect(router.url).toBe(`/products/${targetItem.product.id}`);
    });
    fixture.detectChanges();

    expect(el.querySelector('app-product-quick-view-modal .qv-modal')).toBeNull();
    expect(el.querySelector('app-product-detail h1')?.textContent?.trim()).toBe(
      targetItem.product.name,
    );
  });

  it('pauses on product click, opens Quick View modal, and resumes on close', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const shell = el.querySelector('.glass-shell') as HTMLElement;
    const firstTitle = el.querySelector('app-product-card .product-title') as HTMLAnchorElement;
    firstTitle.click();
    fixture.detectChanges();

    expect(shell.classList.contains('is-paused')).toBe(true);

    const modal = el.querySelector('app-product-quick-view-modal .qv-modal');
    expect(modal).toBeTruthy();
    expect(modal?.textContent).toContain('Add to Cart');
    expect(modal?.textContent).toContain('Buy Now');
    expect(modal?.textContent).toContain('View Details');
    expect(modal?.textContent).not.toContain('941234567V');
    expect(modal?.textContent).not.toContain('@bidlify.lk');

    const closeBtn = el.querySelector('.qv-close-btn') as HTMLButtonElement;
    closeBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('app-product-quick-view-modal .qv-modal')).toBeNull();
    expect(shell.classList.contains('is-paused')).toBe(false);
  });

  it('supports touch swipe navigation without breaking pause/resume state', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const stage = el.querySelector('.carousel-stage') as HTMLElement;
    const shell = el.querySelector('.glass-shell') as HTMLElement;

    const touchStart = new Event('touchstart') as TouchEvent;
    Object.defineProperty(touchStart, 'touches', { value: [{ clientX: 300 }] });
    stage.dispatchEvent(touchStart);
    fixture.detectChanges();
    expect(shell.classList.contains('is-paused')).toBe(true);

    const touchMove = new Event('touchmove') as TouchEvent;
    Object.defineProperty(touchMove, 'touches', { value: [{ clientX: 60 }] });
    stage.dispatchEvent(touchMove);
    fixture.detectChanges();

    stage.dispatchEvent(new Event('touchend'));
    fixture.detectChanges();
    expect(shell.classList.contains('is-paused')).toBe(false);
  });

  it('respects prefers-reduced-motion by pausing automatic scrolling', () => {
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

      const shell = (fixture.nativeElement as HTMLElement).querySelector(
        '.glass-shell',
      ) as HTMLElement;
      expect(shell.classList.contains('is-paused')).toBe(true);
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('renders left Previous and right Next chevron buttons inside .carousel-stage and navigates slides', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const stage = el.querySelector('.carousel-stage') as HTMLElement;
    const prevBtn = stage.querySelector('button.nav-prev-btn') as HTMLButtonElement;
    const nextBtn = stage.querySelector('button.nav-next-btn') as HTMLButtonElement;

    expect(prevBtn).toBeTruthy();
    expect(nextBtn).toBeTruthy();
    expect(prevBtn.querySelector('svg')).toBeTruthy();
    expect(nextBtn.querySelector('svg')).toBeTruthy();

    nextBtn.click();
    fixture.detectChanges();
    const activeDotAfterNext = el.querySelector('.dot-btn.active');
    expect(activeDotAfterNext?.getAttribute('aria-label')).toContain('2');

    prevBtn.click();
    fixture.detectChanges();
    const activeDotAfterPrev = el.querySelector('.dot-btn.active');
    expect(activeDotAfterPrev?.getAttribute('aria-label')).toContain('1');
  });

  it('hides carousel when no active eligible promotions exist', () => {
    sponsoredService.promotions.set([]);
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.sponsored-showcase')).toBeNull();
  });
});
