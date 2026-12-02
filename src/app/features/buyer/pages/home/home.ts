import { Component, inject, signal } from '@angular/core';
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
      this.cart.addItem(action.product, action.quantity);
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

