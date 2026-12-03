import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Product } from '../../../../core/models';
import { AuthService } from '../../../../core/services/auth.service';
import { CartService } from '../../../../core/services/cart.service';
import { CatalogService } from '../../../../core/services/catalog.service';
import { AiRecommendationsComponent } from '../../../../shared/components/ai-recommendations/ai-recommendations';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card';
import { QuickViewCartAction } from '../../../../shared/components/product-quick-view-modal/product-quick-view-modal';
import { SponsoredCarouselComponent } from '../../../../shared/components/sponsored-carousel/sponsored-carousel';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    RouterLink,
    DecimalPipe,
    ProductCardComponent,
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
  protected readonly activeCategorySlug = signal<string>('');

  /** Flagship featured product sourced from existing catalog data for the Hero card. */
  protected readonly heroFeaturedProduct = computed<Product | undefined>(() => {
    const featured = this.catalog.featuredProducts().filter((p) => p.stock > 0);
    if (featured.length > 0) return featured[0];
    return this.catalog.activeProducts().find((p) => p.stock > 0) ?? this.catalog.activeProducts()[0];
  });

  /** Top specifications formatted for the Hero featured product card. */
  protected readonly heroProductSpecs = computed<string[]>(() => {
    const p = this.heroFeaturedProduct();
    if (!p) return [];
    const entries = Object.entries(p.specs ?? {}).slice(0, 4);
    if (entries.length > 0) {
      return entries.map(([key, val]) => `${key}: ${val}`);
    }
    return [p.shortDescription];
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

  private showFeedback(message: string): void {
    this.cartFeedback.set(message);
    setTimeout(() => {
      if (this.cartFeedback() === message) {
        this.cartFeedback.set('');
      }
    }, 3000);
  }
}
