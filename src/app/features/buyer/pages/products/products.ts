import { AfterViewInit, Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Product } from '../../../../core/models';
import { AuthService } from '../../../../core/services/auth.service';
import { CartService } from '../../../../core/services/cart.service';
import { CatalogService } from '../../../../core/services/catalog.service';
import { AiRecommendationsComponent } from '../../../../shared/components/ai-recommendations/ai-recommendations';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card';

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';
type PriceRangeOption = 'all' | 'under-100k' | '100k-300k' | 'above-300k';

export interface ActiveFilterChip {
  key: 'search' | 'category' | 'brand' | 'price' | 'rating' | 'inStock';
  label: string;
}

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    BackButtonComponent,
    ProductCardComponent,
    EmptyStateComponent,
    AiRecommendationsComponent,
  ],
  templateUrl: './products.html',
  styleUrl: './products.scss',
})
export class ProductsComponent implements OnInit, AfterViewInit {
  protected readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly resultsColumn = viewChild<ElementRef<HTMLElement>>('resultsColumn');

  protected readonly selectedCategory = signal<string>('all');
  protected readonly activeCategoryDetails = computed(() => {
    const slug = this.selectedCategory();
    if (!slug || slug === 'all') return null;
    return this.catalog.activeCategories().find((c) => c.slug === slug) ?? null;
  });
  protected readonly selectedBrand = signal<string>('all');
  protected readonly selectedPriceRange = signal<PriceRangeOption>('all');
  protected readonly minRating = signal<number>(0);
  protected readonly inStockOnly = signal<boolean>(false);
  protected readonly sortBy = signal<SortOption>('featured');
  protected readonly mobileFiltersOpen = signal<boolean>(false);
  protected readonly cartFeedback = signal<string>('');

  protected readonly brands = computed(() => {
    const category = this.selectedCategory();
    const source =
      category === 'all'
        ? this.catalog.activeProducts()
        : this.catalog.activeProducts().filter((p) => p.categorySlug === category);
    const unique = new Set(
      source.map((p) => p.brand.trim()).filter((b) => b.length > 0),
    );
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  });

  protected readonly activeFilterChips = computed<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    const query = this.catalog.searchQuery().trim();
    if (query) {
      chips.push({ key: 'search', label: `Search: "${query}"` });
    }
    const cat = this.activeCategoryDetails();
    if (cat) {
      chips.push({ key: 'category', label: `Category: ${cat.name}` });
    }
    if (this.selectedBrand() !== 'all') {
      chips.push({ key: 'brand', label: `Brand: ${this.selectedBrand()}` });
    }
    const price = this.selectedPriceRange();
    if (price !== 'all') {
      const priceLabel =
        price === 'under-100k'
          ? 'Under LKR 100,000'
          : price === '100k-300k'
            ? 'LKR 100,000 – 300,000'
            : 'Above LKR 300,000';
      chips.push({ key: 'price', label: priceLabel });
    }
    if (this.minRating() > 0) {
      chips.push({ key: 'rating', label: `${this.minRating()}★ & above` });
    }
    if (this.inStockOnly()) {
      chips.push({ key: 'inStock', label: 'In Stock Only' });
    }
    return chips;
  });

  protected readonly filteredProducts = computed(() => {
    const query = this.catalog.searchQuery().trim().toLowerCase();
    const category = this.selectedCategory();
    const brand = this.selectedBrand();
    const priceRange = this.selectedPriceRange();
    const rating = this.minRating();
    const inStock = this.inStockOnly();
    const sort = this.sortBy();

    const matches = this.catalog.activeProducts().filter((p) => {
      if (category !== 'all' && p.categorySlug !== category) return false;
      if (brand !== 'all' && p.brand !== brand) return false;
      if (p.rating < rating) return false;
      if (inStock && p.stock <= 0) return false;

      if (priceRange === 'under-100k' && p.price >= 100000) return false;
      if (priceRange === '100k-300k' && (p.price < 100000 || p.price > 300000)) return false;
      if (priceRange === 'above-300k' && p.price <= 300000) return false;

      if (query) {
        const haystack = `${p.name} ${p.brand} ${p.sku} ${p.categoryName}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return [...matches].sort((a, b) => {
      switch (sort) {
        case 'price-asc':
          return a.price - b.price;
        case 'price-desc':
          return b.price - a.price;
        case 'rating':
          return b.rating - a.rating;
        default:
          return Number(b.featured) - Number(a.featured);
      }
    });
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const slug = params.get('slug');
      this.selectedCategory.set(slug ?? 'all');
      this.selectedBrand.set('all');
    });
  }

  ngAfterViewInit(): void {
    if (window.innerWidth >= 1024) {
      const scrollTop = this.resultsColumn()?.nativeElement.scrollTop ?? 0;
      this.catalog.syncScrollPosition(scrollTop);
    } else {
      this.catalog.syncScrollPosition(window.scrollY || document.documentElement.scrollTop || 0);
    }
  }

  protected onCategoryChange(categorySlug: string): void {
    this.selectedCategory.set(categorySlug || 'all');
    this.selectedBrand.set('all');
  }

  protected removeChip(key: ActiveFilterChip['key']): void {
    switch (key) {
      case 'search':
        this.catalog.searchQuery.set('');
        break;
      case 'category':
        this.onCategoryChange('all');
        break;
      case 'brand':
        this.selectedBrand.set('all');
        break;
      case 'price':
        this.selectedPriceRange.set('all');
        break;
      case 'rating':
        this.minRating.set(0);
        break;
      case 'inStock':
        this.inStockOnly.set(false);
        break;
    }
  }

  protected toggleMobileFilters(): void {
    this.mobileFiltersOpen.update((v) => !v);
  }

  protected onResultsScroll(event: Event): void {
    const el = event.target as HTMLElement | null;
    if (el) {
      this.catalog.updateScrollPosition(el.scrollTop);
    }
  }

  protected clearFilters(): void {
    this.catalog.searchQuery.set('');
    this.selectedCategory.set('all');
    this.selectedBrand.set('all');
    this.selectedPriceRange.set('all');
    this.minRating.set(0);
    this.inStockOnly.set(false);
    this.sortBy.set('featured');
  }

  protected handleAddToCart(product: Product): void {
    if (!this.auth.isBuyerSignedIn()) {
      this.auth.openGoogleSignIn(() => {
        this.cart.addItem(product, 1);
        this.showFeedback(`Added ${product.name} to your cart.`);
      });
      return;
    }
    this.cart.addItem(product, 1);
    this.showFeedback(`Added ${product.name} to your cart.`);
  }

  private showFeedback(message: string): void {
    this.cartFeedback.set(message);
    setTimeout(() => {
      if (this.cartFeedback() === message) {
        this.cartFeedback.set('');
      }
    }, 3000);
  }
}
