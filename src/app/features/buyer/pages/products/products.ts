import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { CartActionComponent } from '../../../../shared/components/cart-action/cart-action';
import { Subscription } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PublicCategory, PublicCategoriesService } from '../../../../core/api/public-categories.service';
import { PublicProductPage, PublicProductQuery, PublicProductSort, PublicProductsService } from '../../../../core/api/public-products.service';
import { CatalogSearchService } from '../../../../core/services/catalog-search.service';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';

@Component({ selector: 'app-products', standalone: true, imports: [FormsModule, RouterLink, DecimalPipe, BackButtonComponent, CartActionComponent], templateUrl: './products.html', styleUrl: './products.scss' })
export class ProductsComponent {
  private readonly api = inject(PublicProductsService);
  private readonly categoryApi = inject(PublicCategoriesService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchState = inject(CatalogSearchService);
  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly categoryStatus = signal<'loading' | 'loaded' | 'error'>('loading');
  protected readonly category = signal<string>('all');
  protected readonly page = signal(1);
  protected readonly sort = signal<PublicProductSort>('newest');
  protected readonly minPrice = signal<number | undefined>(undefined);
  protected readonly maxPrice = signal<number | undefined>(undefined);
  protected readonly result = signal<PublicProductPage | null>(null);
  protected readonly status = signal<'loading' | 'loaded' | 'error' | 'invalid'>('loading');
  protected readonly error = signal('');
  protected readonly mobileFiltersOpen = signal(false);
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
      const search = this.searchState.query().trim();
      if (search !== this.previousSearch) { this.previousSearch = search; this.page.set(1); }
      const code = this.category();
      const page = this.page(), sort = this.sort(), minPrice = this.minPrice(), maxPrice = this.maxPrice();
      this.retryVersion();
      const priceError = this.priceError();
      if (priceError) { this.result.set(null); this.error.set(priceError); this.status.set('invalid'); return; }
      if (search.length > 100) { this.result.set(null); this.error.set('Search must be 100 characters or fewer.'); this.status.set('invalid'); return; }
      const categoryStatus = code === 'all' ? 'loaded' : this.categoryStatus();
      if (categoryStatus === 'loading') { this.result.set(null); this.status.set('loading'); return; }
      if (categoryStatus === 'error') { this.result.set(null); this.error.set('Categories are unavailable.'); this.status.set('error'); return; }
      const selected = code === 'all' ? undefined : this.categories().find(item => item.code === code);
      if (code !== 'all' && !selected) { this.result.set(null); this.error.set('This category is not available.'); this.status.set('invalid'); return; }
      const query: PublicProductQuery = { page, pageSize: 20, sort, ...(selected ? { categoryId: selected.id } : {}), ...(search ? { search } : {}), ...(minPrice !== undefined ? { minPrice } : {}), ...(maxPrice !== undefined ? { maxPrice } : {}) };
      this.status.set('loading'); this.result.set(null); this.error.set('');
      const current = () => this.category() === code && this.page() === page && this.sort() === sort && this.minPrice() === minPrice && this.maxPrice() === maxPrice && this.searchState.query().trim() === search && !this.priceError();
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
  protected setSort(value: PublicProductSort): void { this.sort.set(value); this.page.set(1); }
  protected applyPrice(): void {
    const valid = (v: string) => !v || (/^\d{1,16}(?:\.\d{1,2})?$/.test(v) && Number(v) <= Number.MAX_SAFE_INTEGER);
    const min = this.minInput.trim(), max = this.maxInput.trim();
    if (!valid(min) || !valid(max) || (min && max && Number(min) > Number(max))) { const message = 'Enter valid nonnegative prices with up to two decimal places; minimum must not exceed maximum.'; this.activeRequest?.unsubscribe(); this.priceError.set(message); this.error.set(message); this.result.set(null); this.status.set('invalid'); return; }
    this.priceError.set('');
    this.minPrice.set(min ? Number(min) : undefined); this.maxPrice.set(max ? Number(max) : undefined); this.page.set(1); this.retryVersion.update(n => n + 1);
  }
  protected clearFilters(): void { this.searchState.query.set(''); this.category.set('all'); this.minInput = ''; this.maxInput = ''; this.priceError.set(''); this.minPrice.set(undefined); this.maxPrice.set(undefined); this.sort.set('newest'); this.page.set(1); this.retryVersion.update(n => n + 1); }
  protected retry(): void { if (this.categoryStatus() === 'error') this.loadCategories(); this.retryVersion.update(n => n + 1); }
  protected nextPage(): void { const result = this.result(); if (result && this.page() < result.totalPages) this.page.update(n => n + 1); }
  protected previousPage(): void { if (this.page() > 1) this.page.update(n => n - 1); }
}
