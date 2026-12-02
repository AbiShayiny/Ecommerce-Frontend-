import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SponsoredPromotionService } from '../../../core/services/sponsored-promotion.service';
import { SponsoredCarouselComponent } from './sponsored-carousel';

describe('SponsoredCarouselComponent', () => {
  let sponsoredService: SponsoredPromotionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SponsoredCarouselComponent],
      providers: [provideRouter([])],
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
    expect(Number(centerSlide.style.opacity)).toBe(1);

    const cards = el.querySelectorAll('app-product-card');
    cards.forEach((card) => {
      expect(card.querySelector('.sponsored-tag')?.textContent?.trim()).toBe('Sponsored');
    });
  });

  it('pauses automatic movement on hover and resumes on pointer leave', () => {
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const shell = el.querySelector('.glass-shell') as HTMLElement;
    expect(shell.classList.contains('is-paused')).toBe(false);

    shell.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(shell.classList.contains('is-paused')).toBe(true);

    shell.dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(shell.classList.contains('is-paused')).toBe(false);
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
    expect(modal?.textContent).not.toContain('nic');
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

  it('hides carousel when no active eligible promotions exist', () => {
    sponsoredService.promotions.set([]);
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.sponsored-showcase')).toBeNull();
  });
});
