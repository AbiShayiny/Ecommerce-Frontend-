import { Component, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { Product } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';

@Component({
  selector: 'app-product-card-actions',
  standalone: true,
  templateUrl: './product-card-actions.html',
  styleUrl: './product-card-actions.scss',
})
export class ProductCardActionsComponent {
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly product = input.required<Product>();
  readonly handleBuyNowInternally = input<boolean>(true);
  readonly addToCart = output<Product>();
  readonly buyNow = output<Product>();

  protected onAddToCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const prod = this.product();
    if (prod.stock === 0) return;
    this.addToCart.emit(prod);
  }

  protected onBid(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const prod = this.product();
    void this.router.navigate(['/bidding/new', prod.id]);
  }

  protected onBuyNow(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const prod = this.product();
    if (prod.stock === 0) return;

    this.buyNow.emit(prod);

    if (!this.handleBuyNowInternally()) {
      return;
    }

    const proceed = () => {
      const existing = this.cart.items().find((i) => i.productId === prod.id);
      if (!existing) {
        this.cart.addItem(prod, 1);
      }
      void this.router.navigate(['/checkout']);
    };

    if (!this.auth.isBuyerSignedIn()) {
      this.auth.openGoogleSignIn(proceed);
      return;
    }

    proceed();
  }
}

