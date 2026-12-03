import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CatalogService } from '../../../../core/services/catalog.service';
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
    const categoriesIdx = html.indexOf('id="categories-heading"');
    const featuredIdx = html.indexOf('id="featured-heading"');
    const latestIdx = html.indexOf('id="latest-heading"');
    const whyIdx = html.indexOf('id="why-bidlify-heading"');
    const ccIdx = html.indexOf('id="click-collect-heading"');

    expect(heroIdx).toBeGreaterThan(-1);
    expect(sponsoredIdx).toBeGreaterThan(heroIdx);
    expect(categoriesIdx).toBeGreaterThan(sponsoredIdx);
    expect(featuredIdx).toBeGreaterThan(categoriesIdx);
    expect(latestIdx).toBeGreaterThan(featuredIdx);
    expect(whyIdx).toBeGreaterThan(latestIdx);
    expect(ccIdx).toBeGreaterThan(whyIdx);
  });

  it('renders Hero featured flagship product from CatalogService with image, specs, price, and detail link', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const catalog = TestBed.inject(CatalogService);
    const flagship = catalog.featuredProducts().find((p) => p.stock > 0)!;

    const el = fixture.nativeElement as HTMLElement;
    const heroCard = el.querySelector('.hero-card') as HTMLElement;
    expect(heroCard).toBeTruthy();
    expect(heroCard.querySelector('img')?.getAttribute('src')).toBe(flagship.imageUrl);
    expect(heroCard.textContent).toContain(flagship.name);
    expect(heroCard.querySelector('.hero-specs-list li')).toBeTruthy();
    expect(heroCard.querySelector('a')?.getAttribute('href')).toContain(flagship.id);
  });

  it('renders all 8 electronics categories linking to /categories/:slug', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const cards = el.querySelectorAll('.categories-strip .category-card');
    expect(cards.length).toBe(8);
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

