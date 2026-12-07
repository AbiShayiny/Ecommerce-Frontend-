import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Product } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { RatingStarsComponent } from '../rating-stars/rating-stars';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, DecimalPipe, RatingStarsComponent],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
})
export class ProductCardComponent {
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly product = input.required<Product>();
  readonly recommendationReason = input<string>('');
  readonly sponsored = input<boolean>(false);
  readonly quickViewMode = input<boolean>(false);
  readonly landscape = input<boolean>(false);
  readonly addToCart = output<Product>();
  readonly buyNow = output<Product>();
  readonly cardSelect = output<Product>();
  readonly wishlistToggle = output<Product>();

  protected readonly wishlisted = signal(false);

  protected readonly hasRating = computed(() => {
    const rating = this.product().rating;
    return typeof rating === 'number' && Number.isFinite(rating) && rating > 0;
  });

  protected onCardContainerClick(event: Event): void {
    if (this.quickViewMode()) {
      event.preventDefault();
      this.cardSelect.emit(this.product());
    }
  }

  protected onCardSelect(event: Event): void {
    if (this.quickViewMode()) {
      event.preventDefault();
      event.stopPropagation();
      this.cardSelect.emit(this.product());
    }
  }

  protected onAddToCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.addToCart.emit(this.product());
  }

  protected onToggleWishlist(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.wishlisted.update((v) => !v);
    this.wishlistToggle.emit(this.product());
  }

  protected onBuyNow(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const prod = this.product();
    if (prod.stock === 0) return;

    this.buyNow.emit(prod);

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
