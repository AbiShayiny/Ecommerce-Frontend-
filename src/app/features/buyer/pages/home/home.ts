import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CartActionComponent } from '../../../../shared/components/cart-action/cart-action';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card';
import { SponsoredCarouselComponent } from '../../../../shared/components/sponsored-carousel/sponsored-carousel';
import { Subscription } from 'rxjs';
import { PublicCategoriesService, PublicCategory } from '../../../../core/api/public-categories.service';
import { PublicProductsService, PublicProductSummary } from '../../../../core/api/public-products.service';

@Component({ selector: 'app-home', standalone: true, imports: [RouterLink, DecimalPipe, CartActionComponent, ProductCardComponent, SponsoredCarouselComponent], templateUrl: './home.html', styleUrl: './home.scss' })
export class HomeComponent {
  private readonly categoriesApi = inject(PublicCategoriesService);
  private readonly productsApi = inject(PublicProductsService);
  private readonly destroyRef = inject(DestroyRef);
  private categoriesRequest?: Subscription;
  private productsRequest?: Subscription;
  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly products = signal<PublicProductSummary[]>([]);
  protected readonly productTotal = signal(0);
  protected readonly categoriesStatus = signal<'loading' | 'loaded' | 'error'>('loading');
  protected readonly productsStatus = signal<'loading' | 'loaded' | 'error'>('loading');

  protected readonly latestProducts = computed(() => this.products().slice(0, 4));
  protected readonly highlightProducts = computed(() => this.products().slice(0, 4));

  constructor() { this.loadCategories(); this.loadProducts(); }
  protected loadCategories(): void {
    this.categoriesRequest?.unsubscribe(); this.categoriesStatus.set('loading'); this.categories.set([]);
    this.categoriesRequest = this.categoriesApi.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: values => { this.categories.set(values); this.categoriesStatus.set('loaded'); },
      error: () => this.categoriesStatus.set('error'),
    });
  }
  protected loadProducts(): void {
    this.productsRequest?.unsubscribe(); this.productsStatus.set('loading'); this.products.set([]); this.productTotal.set(0);
    this.productsRequest = this.productsApi.list({ page: 1, pageSize: 8, sort: 'newest' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => { this.products.set(page.items); this.productTotal.set(page.totalCount); this.productsStatus.set('loaded'); },
      error: () => this.productsStatus.set('error'),
    });
  }

  protected categoryName(product: PublicProductSummary): string {
    return this.categories().find(category => category.id === product.categoryId)?.name ?? 'Electronics';
  }
}
