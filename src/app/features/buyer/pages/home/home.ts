import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Product } from '../../../../core/models';
import { AuthService } from '../../../../core/services/auth.service';
import { CartService } from '../../../../core/services/cart.service';
import { CatalogService } from '../../../../core/services/catalog.service';
import { AiRecommendationsComponent } from '../../../../shared/components/ai-recommendations/ai-recommendations';
import { ProductCardActionsComponent } from '../../../../shared/components/product-card-actions/product-card-actions';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card';
import {
  ProductQuickViewModalComponent,
  QuickViewCartAction,
} from '../../../../shared/components/product-quick-view-modal/product-quick-view-modal';
import { RatingStarsComponent } from '../../../../shared/components/rating-stars/rating-stars';
import { SponsoredCarouselComponent } from '../../../../shared/components/sponsored-carousel/sponsored-carousel';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    RouterLink,
    DecimalPipe,
    ProductCardComponent,
    ProductCardActionsComponent,
    ProductQuickViewModalComponent,
    RatingStarsComponent,
    AiRecommendationsComponent,
    SponsoredCarouselComponent,
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomeComponent {
  protected readonly catalog = inject(CatalogService);
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly cartFeedback = signal<string>('');
  protected readonly quickViewProduct = signal<Product | null>(null);

  /** Diverse selection of up to 8 active electronics products across categories. */
  protected readonly showcaseProducts = computed<Product[]>(() => {
    const active = this.catalog.activeProducts();
    const picked: Product[] = [];
    const seenCategories = new Set<string>();

    for (const product of active) {
      if (picked.length >= 8) break;
      if (!seenCategories.has(product.categorySlug)) {
        seenCategories.add(product.categorySlug);
        picked.push(product);
      }
    }

    for (const product of active) {
      if (picked.length >= 8) break;
      if (!picked.some((p) => p.id === product.id)) {
        picked.push(product);
      }
    }

    return picked;
  });

  /** Recently added active, approved, in-stock products sorted newest first. */
  protected readonly latestProducts = computed<Product[]>(() =>
    [...this.catalog.activeProducts()]
      .filter((p) => p.stock > 0)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4),
  );

  protected readonly clickCollectSteps = [
    { step: 1, title: 'Browse Electronics', desc: 'Explore verified laptops, phones, audio, and monitors.' },
    { step: 2, title: 'Add Products to Cart', desc: 'Select quantities from live branch-ready inventory.' },
    { step: 3, title: 'Complete Checkout', desc: 'Confirm your contact details and payment option.' },
    { step: 4, title: 'Select Collection Branch', desc: 'Pick your nearest BIDLIFY Click & Collect hub.' },
    { step: 5, title: 'Collect at Branch', desc: 'Inspect your device in person and take it home.' },
  ];

  protected handleAddToCart(product: Product, quantity = 1): void {
    if (!this.auth.isBuyerSignedIn()) {
      this.auth.openGoogleSignIn(() => {
        this.cart.addItem(product, quantity);
        this.showFeedback(`Added ${quantity} × ${product.name} to your cart.`);
      });
      return;
    }

    this.cart.addItem(product, quantity);
    this.showFeedback(`Added ${quantity} × ${product.name} to your cart.`);
  }

  protected handleSponsoredAddToCart(action: QuickViewCartAction): void {
    this.handleAddToCart(action.product, action.quantity);
  }

  protected handleSponsoredBuyNow(action: QuickViewCartAction): void {
    const proceed = () => {
      const existing = this.cart.items().find((i) => i.productId === action.product.id);
      if (!existing) {
        this.cart.addItem(action.product, action.quantity);
      } else if (existing.quantity < action.quantity) {
        this.cart.updateQuantity(action.product.id, action.quantity);
      }
      void this.router.navigate(['/checkout']);
    };

    if (!this.auth.isBuyerSignedIn()) {
      this.auth.openGoogleSignIn(proceed);
      return;
    }

    proceed();
  }

  protected openQuickView(product: Product): void {
    this.quickViewProduct.set(product);
  }

  protected closeQuickView(): void {
    this.quickViewProduct.set(null);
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
