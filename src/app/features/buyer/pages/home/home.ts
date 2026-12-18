
import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import {
  PublicCategoriesService,
  PublicCategory,
} from '../../../../core/api/public-categories.service';
import {
  PublicProductsService,
  PublicProductSummary,
} from '../../../../core/api/public-products.service';
import { AuthService } from '../../../../core/services/auth.service';
import { BuyerCartStore } from '../../../../core/services/buyer-cart.store';

import {
  ProductQuickViewModalComponent,
} from '../../../../shared/components/product-quick-view-modal/product-quick-view-modal';
import { ProductCardComponent, productApiId } from '../../../../shared/components/product-card/product-card';
import { RatingStarsComponent } from '../../../../shared/components/rating-stars/rating-stars';

type HomeProduct = PublicProductSummary & { categoryName: string; categorySlug: string };

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    RouterLink,
    DecimalPipe,
    ProductCardComponent,
    ProductQuickViewModalComponent,
    RatingStarsComponent,
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomeComponent {
  private readonly categoriesApi = inject(PublicCategoriesService);
  private readonly productsApi = inject(PublicProductsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly cart = inject(BuyerCartStore);

  protected readonly auth = inject(AuthService);

  private categoriesRequest?: Subscription;
  private productsRequest?: Subscription;

  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly rawProducts = signal<PublicProductSummary[]>([]);

  protected readonly categoriesStatus = signal<'loading' | 'loaded' | 'error'>('loading');
  protected readonly productsStatus = signal<'loading' | 'loaded' | 'error'>('loading');

  protected readonly cartFeedback = signal<string>('');

  protected readonly quickViewProduct = signal<HomeProduct | null>(null);
  protected readonly quickViewSponsored = signal<boolean>(false);


  protected readonly mappedProducts = computed<HomeProduct[]>(() => {
    const categoryMap = new Map<number, PublicCategory>(
      this.categories().map((category) => [category.id, category]),
    );

    return this.rawProducts().map((item) =>
      this.mapSummaryToProduct(item, categoryMap),
    );
  });

  protected readonly showcaseProducts = computed<HomeProduct[]>(() => {
    const active = this.mappedProducts();
    const picked: HomeProduct[] = [];
    const seenCategories = new Set<string>();

    for (const product of active) {
      if (picked.length >= 8) {
        break;
      }

      if (!seenCategories.has(product.categorySlug)) {
        seenCategories.add(product.categorySlug);
        picked.push(product);
      }
    }

    for (const product of active) {
      if (picked.length >= 8) {
        break;
      }

      if (!picked.some((existing) => existing.id === product.id)) {
        picked.push(product);
      }
    }

    return picked;
  });

  protected readonly featuredProducts = computed<HomeProduct[]>(() =>
    [...this.mappedProducts()]
      .sort(
        (a, b) =>
          (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
          Number(b.isInStock) - Number(a.isInStock),
      )
      .slice(0, 4),
  );

  protected readonly latestProducts = computed<HomeProduct[]>(() =>
    [...this.mappedProducts()]
      .filter((product) => product.isInStock)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4),
  );

  protected readonly clickCollectSteps = [
    {
      step: 1,
      title: 'Browse Electronics',
      desc: 'Explore verified laptops, phones, audio, and monitors.',
    },
    {
      step: 2,
      title: 'Add Products to Cart',
      desc: 'Select quantities from available products.',
    },
    {
      step: 3,
      title: 'Complete Checkout',
      desc: 'Confirm your contact details and payment option.',
    },
    {
      step: 4,
      title: 'Select Collection Branch',
      desc: 'Follow the collection details provided for your order.',
    },
    {
      step: 5,
      title: 'Collect at Branch',
      desc: 'Inspect your device in person and take it home.',
    },
  ];

  private readonly pendingCartAction = signal<{ product: HomeProduct; quantity: number; navigate: boolean; showToast: boolean; version: number } | null>(null);

  constructor() {
    effect(() => {
      const pending = this.pendingCartAction();
      if (!pending) return;
      if (!this.auth.isBuyerSignedIn() || this.auth.sessionVersion() !== pending.version) {
        this.pendingCartAction.set(null);
        return;
      }
      if (this.cart.busy()) return;
      const message = this.cart.message();
      const error = this.cart.error();
      if (!message && !error) return;
      this.pendingCartAction.set(null);
      if (error) this.showFeedback(error);
      else if (pending.navigate) { this.closeQuickView(); void this.router.navigate(['/checkout']); }
      else if (pending.showToast) this.showFeedback(`Added ${pending.quantity} ? ${pending.product.name} to your cart.`);
    });
    this.loadCategories();
    this.loadProducts();
  }

  protected loadCategories(): void {
    this.categoriesRequest?.unsubscribe();

    this.categoriesStatus.set('loading');
    this.categories.set([]);

    this.categoriesRequest = this.categoriesApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (values) => {
          this.categories.set(values);
          this.categoriesStatus.set('loaded');
        },
        error: () => this.categoriesStatus.set('error'),
      });
  }

  protected loadProducts(): void {
    this.productsRequest?.unsubscribe();

    this.productsStatus.set('loading');
    this.rawProducts.set([]);

    this.productsRequest = this.productsApi
      .list({ page: 1, pageSize: 8, sort: 'newest' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.rawProducts.set(page.items);
          this.productsStatus.set('loaded');
        },
        error: () => this.productsStatus.set('error'),
      });
  }

  protected stockLabel(product: HomeProduct): string {
    return product.isInStock ? 'In stock' : 'Out of stock';
  }

  protected handleAddToCart(product: HomeProduct, quantity = 1): void {
    if (!product.isInStock) {
      return;
    }

    if (!this.auth.isBuyerSignedIn()) {
      if (this.auth.session().status === 'authenticated') {
        this.showFeedback('Sign in as a Buyer to add items to your cart.');
        return;
      }

      this.auth.openGoogleSignIn(() => {
        this.performAddToCart(product, quantity);
      });

      return;
    }

    this.performAddToCart(product, quantity);
  }

  protected handleBuyNow(product: HomeProduct, quantity = 1): void {
    if (!product.isInStock) {
      return;
    }

    const proceed = () => this.performAddToCart(product, quantity, false, true);

    if (!this.auth.isBuyerSignedIn()) {
      if (this.auth.session().status === 'authenticated') {
        this.showFeedback('Sign in as a Buyer to checkout.');
        return;
      }

      this.auth.openGoogleSignIn(proceed);
      return;
    }

    proceed();
  }

  protected openQuickView(product: HomeProduct, sponsored = false): void {
    this.quickViewProduct.set(product);
    this.quickViewSponsored.set(sponsored);
  }

  protected closeQuickView(): void {
    this.quickViewProduct.set(null);
    this.quickViewSponsored.set(false);
  }

  private performAddToCart(product: HomeProduct, quantity: number, showToast = true, navigate = false): void {
    const id = productApiId(product.id);
    if (id === null) { this.showFeedback('This product cannot be added to the cart.'); return; }
    if (this.cart.busy() || this.pendingCartAction()) return;
    if (this.cart.status() !== 'ready' || !this.cart.cart()) {
      this.cart.load();
      this.showFeedback('Refreshing your cart. Please try again in a moment.');
      return;
    }
    this.cartFeedback.set('');
    this.pendingCartAction.set({ product, quantity, showToast, navigate, version: this.auth.sessionVersion() });
    this.cart.add(id, quantity);
  }

  private mapSummaryToProduct(item: PublicProductSummary, categories: Map<number, PublicCategory>): HomeProduct {
    const category = categories.get(item.categoryId);
    return { ...item, categoryName: category?.name ?? 'Electronics', categorySlug: category?.code ?? 'electronics' };
  }

  protected readonly failedImages = signal<ReadonlySet<number>>(new Set());
  protected imageFailed(id: number): void { this.failedImages.update(ids => new Set([...ids, id])); }

  private showFeedback(message: string): void {
    this.cartFeedback.set(message);

    setTimeout(() => {
      if (this.cartFeedback() === message) {
        this.cartFeedback.set('');
      }
    }, 3000);
  }

  protected categoryName(product: HomeProduct): string {
    return (
      this.categories().find(
        (category) => category.id === product.categoryId,
      )?.name ?? 'Electronics'
    );
  }
}
