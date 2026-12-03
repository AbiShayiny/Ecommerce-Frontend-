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
    expect(el.querySelectorAll('.results-column app-product-card').length).toBe(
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
      (fixture.nativeElement as HTMLElement).querySelectorAll('.results-column app-product-card')
        .length,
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
    expect(el.querySelectorAll('.results-column app-product-card').length).toBe(0);
    expect(el.querySelector('app-empty-state')).toBeTruthy();
  });
});
