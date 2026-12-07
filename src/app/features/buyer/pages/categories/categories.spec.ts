import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CatalogService } from '../../../../core/services/catalog.service';
import { CategoriesComponent } from './categories';

describe('CategoriesComponent (Dedicated Categories Screen)', () => {
  let catalog: CatalogService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoriesComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    catalog = TestBed.inject(CatalogService);
  });

  it('renders all active electronics categories with icon, name, description, dynamic product count, and Explore link', () => {
    const fixture = TestBed.createComponent(CategoriesComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-back-button')).toBeTruthy();

    const activeCats = catalog.activeCategories();
    const cards = el.querySelectorAll('.cat-card');
    expect(cards.length).toBe(activeCats.length);

    activeCats.forEach((cat, idx) => {
      const card = cards[idx];
      expect(card.querySelector('.cat-icon-box svg')).toBeTruthy();
      expect(card.querySelector('h2')?.textContent?.trim()).toBe(cat.name);
      expect(card.querySelector('p')?.textContent?.trim()).toBe(cat.description);
      expect(card.querySelector('.count-pill')?.textContent).toContain(`${cat.productCount}`);
      expect(card.querySelector('.btn-explore')?.getAttribute('href')).toContain(cat.slug);
    });
  });

  it('calculates category product counts dynamically from activeProducts()', () => {
    const laptopsBefore = catalog
      .activeCategories()
      .find((c) => c.slug === 'laptops')!.productCount;

    catalog.addProduct({
      sku: 'TEST-LAP-999',
      name: 'Test Laptop X1',
      brand: 'BIDLIFY',
      categoryId: 'cat-laptops',
      categoryName: 'Laptops & Ultrabooks',
      categorySlug: 'laptops',
      price: 250000,
      stock: 5,
      shortDescription: 'Test ultrabook',
      description: 'Test ultrabook description',
      specs: { CPU: 'Core Ultra 5' },
      imageUrl: 'assets/placeholder.png',
      supplierId: 'sup-01',
      supplierName: 'TechNova',
      rating: 4.5,
      reviewCount: 0,
      featured: false,
      active: true,
      approvalStatus: 'Active',
    } as any);

    const laptopsAfter = catalog
      .activeCategories()
      .find((c) => c.slug === 'laptops')!.productCount;

    expect(laptopsAfter).toBe(laptopsBefore + 1);
  });

  it('renders the hero section with Electronics-Only kicker, 4 feature highlights, showcase image, and orange wave', () => {
    const fixture = TestBed.createComponent(CategoriesComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.kicker')?.textContent?.trim()).toBe('ELECTRONICS-ONLY MARKETPLACE');
    expect(el.querySelector('.hero-heading')?.textContent).toContain('Electronics');
    expect(el.querySelector('.hero-heading')?.textContent).toContain('Categories');
    expect(el.querySelectorAll('.feature-item').length).toBe(4);
    expect(el.querySelector('.showcase-img')?.getAttribute('src')).toBe(
      'images/categories-hero-showcase.jpg',
    );
    expect(el.querySelector('.hero-orange-wave')).toBeTruthy();
  });
});

