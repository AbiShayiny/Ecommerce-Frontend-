import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../../../core/models';
import { AuthService } from '../../../../core/services/auth.service';
import { CartService } from '../../../../core/services/cart.service';
import { WishlistService } from '../../../../core/services/wishlist.service';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';
import { ProductCardComponent } from '../../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-buyer-wishlist',
  standalone: true,
  imports: [RouterLink, BackButtonComponent, ProductCardComponent],
  templateUrl: './wishlist.html',
  styleUrl: './wishlist.scss',
})
export class BuyerWishlistComponent {
  protected readonly wishlist = inject(WishlistService);
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);

  protected readonly feedback = signal('');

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
    this.feedback.set(message);
    setTimeout(() => {
      if (this.feedback() === message) {
        this.feedback.set('');
      }
    }, 3000);
  }
}

