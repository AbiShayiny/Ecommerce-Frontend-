import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../../app';
import { routes } from '../../../../app.routes';
import { CatalogService } from '../../../../core/services/catalog.service';
import { NavigationHistoryService } from '../../../../core/services/navigation-history.service';

describe('Category Navigation & Filtering Flows', () => {
  let router: Router;
  let catalog: CatalogService;
  let navHistory: NavigationHistoryService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();

    router = TestBed.inject(Router);
    catalog = TestBed.inject(CatalogService);
    navHistory = TestBed.inject(NavigationHistoryService);
  });

  it('filters ProductsComponent to only Laptops on /categories/laptops and returns to / on Back', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/');
    fixture.detectChanges();

    await router.navigateByUrl('/categories/laptops');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const expectedLaptops = catalog
      .activeProducts()
      .filter((p) => p.categorySlug === 'laptops');
    expect(el.querySelectorAll('.product-grid--catalog app-product-card').length).toBe(
      expectedLaptops.length,
    );
    expect(el.querySelector('h1')?.textContent).toContain('Laptops');

    navHistory.goBack();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/');
  });

  it('navigates Landing -> /categories -> /categories/audio -> Back returns to /categories', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/');
    fixture.detectChanges();

    await router.navigateByUrl('/categories');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-categories')).toBeTruthy();

    await router.navigateByUrl('/categories/audio');
    fixture.detectChanges();
    const audioProducts = catalog
      .activeProducts()
      .filter((p) => p.categorySlug === 'audio');
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.product-grid--catalog app-product-card',
      ).length,
    ).toBe(audioProducts.length);

    navHistory.goBack();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/categories');
  });

  it('shows empty state when navigating to a category with 0 products', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/categories/pc-components');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.product-grid--catalog app-product-card').length).toBe(0);
    expect(el.querySelector('app-empty-state')).toBeTruthy();
    const brandSelect = el.querySelector('#filter-brand') as HTMLSelectElement;
    expect(brandSelect.disabled).toBe(true);
    expect(el.querySelector('.field-hint')?.textContent).toContain('No brands available');
  });

  it('dynamically updates Brand options when Category changes, resets brand to all, and clears all filters', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/products');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const categorySelect = el.querySelector('#filter-category') as HTMLSelectElement;
    const brandSelect = el.querySelector('#filter-brand') as HTMLSelectElement;

    const allBrandsCount = Array.from(
      new Set(catalog.activeProducts().map((p) => p.brand)),
    ).length;
    expect(brandSelect.options.length).toBe(allBrandsCount + 1);

    // Switch Category to Laptops -> only laptop brands appear
    categorySelect.value = 'laptops';
    categorySelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const expectedLaptopBrands = Array.from(
      new Set(
        catalog
          .activeProducts()
          .filter((p) => p.categorySlug === 'laptops')
          .map((p) => p.brand),
      ),
    ).sort();
    const renderedLaptopBrands = Array.from(brandSelect.options)
      .slice(1)
      .map((o) => o.value);
    expect(renderedLaptopBrands).toEqual(expectedLaptopBrands);
    expect(brandSelect.value).toBe('all');

    // Select a specific brand and combine with price filter
    brandSelect.value = expectedLaptopBrands[0];
    brandSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const priceSelect = el.querySelector('#filter-price') as HTMLSelectElement;
    priceSelect.value = 'above-300k';
    priceSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const filteredCards = el.querySelectorAll('.results-column app-product-card');
    expect(filteredCards.length).toBeGreaterThan(0);

    // Switch Category to Smartphones -> brand must reset to 'all' and show smartphone brands
    categorySelect.value = 'smartphones';
    categorySelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(brandSelect.value).toBe('all');
    const expectedPhoneBrands = Array.from(
      new Set(
        catalog
          .activeProducts()
          .filter((p) => p.categorySlug === 'smartphones')
          .map((p) => p.brand),
      ),
    ).sort();
    expect(
      Array.from(brandSelect.options)
        .slice(1)
        .map((o) => o.value),
    ).toEqual(expectedPhoneBrands);

    // Clear All Filters resets Category, Brand, Price, Rating, and Search
    catalog.searchQuery.set('Galaxy');
    const ratingSelect = el.querySelector('#filter-rating') as HTMLSelectElement;
    ratingSelect.value = '4.5';
    ratingSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    (el.querySelector('.clear-link') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(categorySelect.value).toBe('all');
    expect(brandSelect.value).toBe('all');
    expect(priceSelect.value).toBe('all');
    expect(ratingSelect.value).toBe('0');
    expect(catalog.searchQuery()).toBe('');
    expect(brandSelect.options.length).toBe(allBrandsCount + 1);
  });

  it('renders breadcrumb, removable active filter chips, and In Stock filter', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/categories/laptops');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.breadcrumb')?.textContent).toContain('Home');
    expect(el.querySelector('.breadcrumb')?.textContent).toContain('Shop');
    expect(el.querySelector('.breadcrumb')?.textContent).toContain('Laptops');

    const chips = el.querySelectorAll('.active-chips-bar .filter-chip');
    expect(chips.length).toBe(1);
    expect(chips[0].textContent).toContain('Category:');

    const inStockCheck = el.querySelector('#filter-instock') as HTMLInputElement;
    inStockCheck.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.active-chips-bar .filter-chip').length).toBe(2);

    (el.querySelector('.active-chips-bar .filter-chip') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect((el.querySelector('#filter-category') as HTMLSelectElement).value).toBe('all');
    expect(el.querySelector('.results-column .ai-rec-wrapper app-ai-recommendations')).toBeTruthy();
  });

  it('moves Search Bar from Navbar to bottom of Products page after scrolling and restores it at top', async () => {
    catalog.resetScrollPosition();
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/products');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    // At top: Search Bar is in Navbar, not at bottom
    expect(el.querySelectorAll('app-catalog-search-bar').length).toBe(1);
    expect(el.querySelector('app-navbar app-catalog-search-bar')).toBeTruthy();
    expect(el.querySelector('.fixed-bottom-search')).toBeNull();

    // Scroll results column down past threshold -> Navbar Search disappears, fixed bottom Search appears
    const resultsCol = el.querySelector('.results-column') as HTMLElement;
    Object.defineProperty(resultsCol, 'scrollTop', { value: 200, configurable: true });
    resultsCol.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el.querySelectorAll('app-catalog-search-bar').length).toBe(1);
    expect(el.querySelector('app-navbar app-catalog-search-bar')).toBeNull();
    expect(el.querySelector('.fixed-bottom-search app-catalog-search-bar')).toBeTruthy();
    expect(el.querySelector('.buyer-shell.has-bottom-search')).toBeTruthy();

    // Search works from fixed bottom position
    const searchInput = el.querySelector('.fixed-bottom-search input[type="search"]') as HTMLInputElement;
    const searchForm = el.querySelector('.fixed-bottom-search form') as HTMLFormElement;
    searchInput.value = 'Galaxy';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    searchForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(catalog.searchQuery()).toBe('Galaxy');
    expect(el.querySelectorAll('.product-grid--catalog app-product-card').length).toBeLessThan(
      catalog.activeProducts().length,
    );

    // Scroll back to top -> fixed bottom Search disappears, Navbar Search returns
    Object.defineProperty(resultsCol, 'scrollTop', { value: 0, configurable: true });
    resultsCol.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();

    expect(el.querySelectorAll('app-catalog-search-bar').length).toBe(1);
    expect(el.querySelector('app-navbar app-catalog-search-bar')).toBeTruthy();
    expect(el.querySelector('.fixed-bottom-search')).toBeNull();
  });
});
