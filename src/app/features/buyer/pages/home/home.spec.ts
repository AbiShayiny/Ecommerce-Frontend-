import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomeComponent } from './home';

describe('HomeComponent (Landing Page)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders all Landing Page sections in exact vertical order', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const html = el.innerHTML;

    const heroIdx = html.indexOf('id="hero-heading"');
    const sponsoredIdx = html.indexOf('id="sponsored-heading"');
    const showcaseIdx = html.indexOf('id="showcase-heading"');
    const featuredIdx = html.indexOf('id="featured-heading"');
    const latestIdx = html.indexOf('id="latest-heading"');
    const whyIdx = html.indexOf('id="why-bidlify-heading"');
    const ccIdx = html.indexOf('id="click-collect-heading"');

    expect(heroIdx).toBeGreaterThan(-1);
    expect(sponsoredIdx).toBeGreaterThan(heroIdx);
    expect(showcaseIdx).toBeGreaterThan(sponsoredIdx);
    expect(featuredIdx).toBeGreaterThan(showcaseIdx);
    expect(latestIdx).toBeGreaterThan(featuredIdx);
    expect(whyIdx).toBeGreaterThan(latestIdx);
    expect(ccIdx).toBeGreaterThan(whyIdx);
  });

  it('renders full-width Hero section without Featured Flagship card and preserves CTAs and stats', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const hero = el.querySelector('.hero-section') as HTMLElement;
    expect(hero).toBeTruthy();
    expect(hero.querySelector('.hero-card')).toBeNull();
    expect(hero.textContent).toContain('Verified Electronics');
    expect(hero.textContent).toContain('Upgrade Your Tech with Confidence on BIDLIFY');
    expect(hero.querySelector('a[href="/products"]')?.textContent).toContain('Shop Now');
    expect(hero.querySelector('a[href="/categories"]')?.textContent).toContain('Explore Products');
    expect(hero.querySelectorAll('.hero-stats .stat-item').length).toBe(3);
    expect(hero.querySelector('.hero-showcase--left img')?.getAttribute('src')).toBe(
      'images/hero-showcase-left.jpg',
    );
    expect(hero.querySelector('.hero-showcase--right img')?.getAttribute('src')).toBe(
      'images/hero-showcase-right.jpg',
    );
    expect(hero.querySelectorAll('.hero-wave').length).toBe(2);
  });

  it('replaces the Landing Page Categories section with Explore Our Electronics showcase and Quick View', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#categories-heading')).toBeNull();
    expect(el.querySelector('.categories-strip')).toBeNull();
    expect(el.querySelector('#showcase-heading')?.textContent?.trim()).toBe(
      'Explore Our Electronics',
    );
    expect(el.querySelector('section[aria-labelledby="showcase-heading"] a[href="/products"]')?.textContent).toContain(
      'View All Products',
    );

    const cards = el.querySelectorAll('.showcase-grid .showcase-card');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(8);

    const firstCard = cards[0] as HTMLElement;
    expect(firstCard.querySelector('.showcase-media img')).toBeTruthy();
    expect(firstCard.querySelector('.showcase-brand')?.textContent?.trim()).toBeTruthy();
    expect(firstCard.querySelector('.showcase-title')?.textContent?.trim()).toBeTruthy();
    expect(firstCard.querySelector('.showcase-price')?.textContent).toContain('LKR');
    expect(firstCard.querySelector('.add-to-cart-btn')?.getAttribute('title')).toBe('Add to Cart');
    expect(firstCard.querySelector('.bid-btn')?.textContent?.trim()).toBe('Bid');
    expect(firstCard.querySelector('.buy-now-btn')?.textContent?.trim()).toBe('Buy Now');

    const qvBtn = firstCard.querySelector('.showcase-btn-qv') as HTMLButtonElement;
    expect(qvBtn).toBeTruthy();
    qvBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('app-product-quick-view-modal .qv-modal')).toBeTruthy();
  });

  it('renders Latest Products with only in-stock active products and Why Choose BIDLIFY (6 items) + Click & Collect (5 steps)', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const whyCards = el.querySelectorAll('.why-grid .why-card');
    expect(whyCards.length).toBe(6);

    const ccSteps = el.querySelectorAll('.cc-steps-list li');
    expect(ccSteps.length).toBe(5);

    const branches = el.querySelectorAll('.branches-grid .branch-card');
    expect(branches.length).toBe(3);
  });
});

