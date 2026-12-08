import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CartActionComponent } from '../../../../shared/components/cart-action/cart-action';
import { Subscription } from 'rxjs';
import { PublicCategoriesService, PublicCategory } from '../../../../core/api/public-categories.service';
import { PublicProductsService, PublicProductSummary } from '../../../../core/api/public-products.service';

@Component({ selector: 'app-home', standalone: true, imports: [RouterLink, DecimalPipe, CartActionComponent], templateUrl: './home.html', styleUrl: './home.scss' })
export class HomeComponent {
  private readonly categoriesApi = inject(PublicCategoriesService);
  private readonly productsApi = inject(PublicProductsService);
  private readonly destroyRef = inject(DestroyRef);
  private categoriesRequest?: Subscription;
  private productsRequest?: Subscription;
  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly products = signal<PublicProductSummary[]>([]);
  protected readonly categoriesStatus = signal<'loading' | 'loaded' | 'error'>('loading');
  protected readonly productsStatus = signal<'loading' | 'loaded' | 'error'>('loading');

  constructor() { this.loadCategories(); this.loadProducts(); }
  protected loadCategories(): void {
    this.categoriesRequest?.unsubscribe(); this.categoriesStatus.set('loading'); this.categories.set([]);
    this.categoriesRequest = this.categoriesApi.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: values => { this.categories.set(values); this.categoriesStatus.set('loaded'); },
      error: () => this.categoriesStatus.set('error'),
    });
  }
  protected loadProducts(): void {
    this.productsRequest?.unsubscribe(); this.productsStatus.set('loading'); this.products.set([]);
    this.productsRequest = this.productsApi.list({ page: 1, pageSize: 8, sort: 'newest' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => { this.products.set(page.items); this.productsStatus.set('loaded'); },
      error: () => this.productsStatus.set('error'),
    });
  }
}
