import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PublicCategory, PublicCategoriesService } from '../../../../core/api/public-categories.service';
import { PublicProductPage, PublicProductQuery, PublicProductSort, PublicProductSummary, PublicProductsService } from '../../../../core/api/public-products.service';
import { CatalogSearchService } from '../../../../core/services/catalog-search.service';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card';
import { ProductQuickViewModalComponent } from '../../../../shared/components/product-quick-view-modal/product-quick-view-modal';
import { AiRecommendationsComponent } from '../../../../shared/components/ai-recommendations/ai-recommendations';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

type PriceRangeOption = 'all' | 'under-100k' | '100k-300k' | 'above-300k';
export interface ActiveFilterChip { key: 'search' | 'category' | 'price' | 'brand'; label: string; }

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    BackButtonComponent,
    ProductCardComponent,
    ProductQuickViewModalComponent,
    AiRecommendationsComponent,
    EmptyStateComponent
  ],
  templateUrl: './products.html',
  styleUrl: './products.scss'
})

export class ProductsComponent {
  private readonly api = inject(PublicProductsService);
  private readonly categoryApi = inject(PublicCategoriesService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchState = inject(CatalogSearchService);
  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly categoryStatus = signal<'loading' | 'loaded' | 'error'>('loading');
  protected readonly category = signal<string>('all');
  protected readonly brand = signal('');
  protected readonly brands = signal<string[]>([]);
  protected readonly brandStatus = signal<'loading' | 'loaded' | 'error'>('loading');
  private readonly brandRetry = signal(0);
  protected readonly page = signal(1);
  protected readonly sort = signal<PublicProductSort>('newest');
  protected readonly selectedPriceRange = signal<PriceRangeOption>('all');
  protected readonly minPrice = signal<number | undefined>(undefined);
  protected readonly maxPrice = signal<number | undefined>(undefined);
  protected readonly result = signal<PublicProductPage | null>(null);
  protected readonly status = signal<'loading' | 'loaded' | 'error' | 'invalid'>('loading');
  protected readonly error = signal('');
  protected readonly resolveImageUrl = (value: string | null | undefined) => this.api.resolveImageUrl(value);
  protected readonly mobileFiltersOpen = signal(false);
  protected readonly quickViewProduct = signal<PublicProductSummary | null>(null);
  protected readonly activeCategoryDetails = computed(() => {
    const code = this.category();
    return code === 'all' ? null : this.categories().find(item => item.code === code) ?? null;
  });
  protected readonly activeFilterChips = computed<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    const search = this.searchState.query().trim();
    if (search) chips.push({ key: 'search', label: `Search: "${search}"` });
    const category = this.activeCategoryDetails();
    if (category) chips.push({ key: 'category', label: `Category: ${category.name}` });
    const price = this.selectedPriceRange();
    if (price !== 'all') chips.push({ key: 'price', label: price === 'under-100k' ? 'Under LKR 100,000' : price === '100k-300k' ? 'LKR 100,000 – 300,000' : 'Above LKR 300,000' });
    if (price === 'all' && (this.minPrice() !== undefined || this.maxPrice() !== undefined)) chips.push({ key: 'price', label: `LKR ${this.minPrice() ?? 0} – ${this.maxPrice() ?? 'up'}` });
    if (this.brand()) chips.push({ key: 'brand', label: `Brand: ${this.brand()}` });
    return chips;
  });
  protected minInput = '';
  protected maxInput = '';
  private readonly retryVersion = signal(0);
  private readonly priceError = signal('');
  private activeRequest?: Subscription;
  private previousSearch = '';

  constructor() {
    this.loadCategories();
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.category.set(params.get('slug') ?? 'all'); this.page.set(1);
    });
    effect(onCleanup => {
      const code = this.category();
      const state = code === 'all' ? 'loaded' : this.categoryStatus();
      const selected = code === 'all' ? undefined : this.categories().find(item => item.code === code);
      this.brandRetry();
      if (code !== 'all' && (state !== 'loaded' || !selected)) return;
      this.brandStatus.set('loading');
      const request = this.api.brands(selected?.id).subscribe({
        next: values => {
          if (!Array.isArray(values) || !values.every(value => typeof value === 'string')) { this.brandStatus.set('error'); return; }
          this.brands.set(values);
          this.brand.update(current => values.some(value => value.toLowerCase() === current.toLowerCase()) ? current : '');
          this.brandStatus.set('loaded');
        },
        error: () => { this.brands.set([]); this.brandStatus.set('error'); }
      });
      onCleanup(() => request.unsubscribe());
    });
    effect(onCleanup => {
      const search = this.searchState.query().trim();
      if (search !== this.previousSearch) { this.previousSearch = search; this.page.set(1); }
      const code = this.category();
      this.retryVersion();
const page = this.page(),
  sort = this.sort(),
  minPrice = this.minPrice(),
  maxPrice = this.maxPrice(),
  brand = this.brand();
      const priceError = this.priceError();
      if (priceError) { this.result.set(null); this.error.set(priceError); this.status.set('invalid'); return; }
      if (search.length > 100) { this.result.set(null); this.error.set('Search must be 100 characters or fewer.'); this.status.set('invalid'); return; }
      const categoryStatus = code === 'all' ? 'loaded' : this.categoryStatus();
      if (categoryStatus === 'loading') { this.result.set(null); this.status.set('loading'); return; }
      if (categoryStatus === 'error') { this.result.set(null); this.error.set('Categories are unavailable.'); this.status.set('error'); return; }
      const selected = code === 'all' ? undefined : this.categories().find(item => item.code === code);
      if (code !== 'all' && !selected) { this.result.set(null); this.error.set('This category is not available.'); this.status.set('invalid'); return; }
     const query: PublicProductQuery = {
  page,
  pageSize: 20,
  sort,
  ...(selected ? { categoryId: selected.id } : {}),
  ...(search ? { search } : {}),
  ...(minPrice !== undefined ? { minPrice } : {}),
  ...(maxPrice !== undefined ? { maxPrice } : {}),
  ...(brand ? { brand } : {})
};

this.status.set('loading');
this.result.set(null);
this.error.set('');

const current = () =>
  this.category() === code &&
  this.page() === page &&
  this.sort() === sort &&
  this.minPrice() === minPrice &&
  this.maxPrice() === maxPrice &&
  this.brand() === brand &&
  this.searchState.query().trim() === search &&
  !this.priceError();
      const request = this.api.list(query).subscribe({ next: value => { if (current()) { this.result.set(value); this.status.set('loaded'); } }, error: () => { if (current()) { this.error.set('Products are currently unavailable.'); this.status.set('error'); } } });
      this.activeRequest = request;
      onCleanup(() => request.unsubscribe());
    });
  }
  protected loadCategories(): void {
    this.categoryStatus.set('loading');
    this.categoryApi.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { this.categories.set(values); this.categoryStatus.set('loaded'); }, error: () => this.categoryStatus.set('error') });
  }
  protected setCategory(value: string): void { this.category.set(value); this.page.set(1); }

  protected retryBrands(): void { this.brandRetry.update(value => value + 1); }
  protected setSort(value: PublicProductSort): void { this.sort.set(value); this.page.set(1); }
  protected setPriceRange(value: PriceRangeOption): void {
    this.selectedPriceRange.set(value);
    this.priceError.set('');
    this.minInput = ''; this.maxInput = '';
    this.minPrice.set(value === '100k-300k' ? 100000 : value === 'above-300k' ? 300000.01 : undefined);
    this.maxPrice.set(value === 'under-100k' ? 99999.99 : value === '100k-300k' ? 300000 : undefined);
    this.page.set(1);
  }
  protected setBrand(value: string): void { this.brand.set(value.trim().slice(0, 100)); this.page.set(1); }

protected applyPrice(): void {
  const valid = (v: string) =>
    !v ||
    (/^\d{1,16}(?:\.\d{1,2})?$/.test(v) &&
      Number(v) <= Number.MAX_SAFE_INTEGER);

  const min = this.minInput.trim();
  const max = this.maxInput.trim();

  if (
    !valid(min) ||
    !valid(max) ||
    (min && max && Number(min) > Number(max))
  ) {
    const message =
      'Enter valid nonnegative prices with up to two decimal places; minimum must not exceed maximum.';

    this.activeRequest?.unsubscribe();
    this.priceError.set(message);
    this.error.set(message);
    this.result.set(null);
    this.status.set('invalid');
    return;
  }

  this.priceError.set('');
  this.selectedPriceRange.set('all');
  this.minPrice.set(min ? Number(min) : undefined);
  this.maxPrice.set(max ? Number(max) : undefined);
  this.page.set(1);
  this.retryVersion.update(n => n + 1);
}

protected clearFilters(): void {
  this.searchState.query.set('');
  this.category.set('all');
  this.minInput = '';
  this.maxInput = '';
  this.selectedPriceRange.set('all');
  this.priceError.set('');
  this.minPrice.set(undefined);
  this.maxPrice.set(undefined);
  this.brand.set('');
  this.sort.set('newest');
  this.page.set(1);
  this.retryVersion.update(n => n + 1);
}

protected removeChip(key: ActiveFilterChip['key']): void {
  if (key === 'search') this.searchState.query.set('');
  if (key === 'category') this.setCategory('all');

  if (key === 'price') {
    this.selectedPriceRange.set('all');
    this.minInput = '';
    this.maxInput = '';
    this.priceError.set('');
    this.minPrice.set(undefined);
    this.maxPrice.set(undefined);
    this.page.set(1);
  }

  if (key === 'brand') this.brand.set('');
}

protected toggleMobileFilters(): void {
  this.mobileFiltersOpen.update(value => !value);
}
  protected retry(): void { if (this.categoryStatus() === 'error') this.loadCategories(); this.retryVersion.update(n => n + 1); }
  protected nextPage(): void { const result = this.result(); if (result && this.page() < result.totalPages) this.page.update(n => n + 1); }
  protected previousPage(): void { if (this.page() > 1) this.page.update(n => n - 1); }
  protected categoryName(product: PublicProductSummary): string { return this.categories().find(item => item.id === product.categoryId)?.name ?? 'Electronics'; }
  protected openQuickView(product: PublicProductSummary): void { this.quickViewProduct.set(product); }
  protected closeQuickView(): void { this.quickViewProduct.set(null); }
};
