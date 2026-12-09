import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../../core/models';
import { WishlistService } from '../../../core/services/wishlist.service';
import { ProductCardActionsComponent } from '../product-card-actions/product-card-actions';
import { RatingStarsComponent } from '../rating-stars/rating-stars';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, DecimalPipe, RatingStarsComponent, ProductCardActionsComponent],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
})
export class ProductCardComponent {
  private readonly wishlist = inject(WishlistService);

  readonly product = input.required<Product>();
  readonly recommendationReason = input<string>('');
  readonly sponsored = input<boolean>(false);
  readonly quickViewMode = input<boolean>(false);
  readonly landscape = input<boolean>(false);
  readonly addToCart = output<Product>();
  readonly buyNow = output<Product>();
  readonly cardSelect = output<Product>();
  readonly wishlistToggle = output<Product>();

  protected readonly wishlisted = computed(() => this.wishlist.isWishlisted(this.product().id));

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

  protected onToggleWishlist(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.wishlist.toggleWishlist(this.product());
    this.wishlistToggle.emit(this.product());
  }
}
