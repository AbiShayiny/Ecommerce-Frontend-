import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../../core/models';
import { RatingStarsComponent } from '../rating-stars/rating-stars';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, DecimalPipe, RatingStarsComponent],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
})
export class ProductCardComponent {
  readonly product = input.required<Product>();
  readonly recommendationReason = input<string>('');
  readonly sponsored = input<boolean>(false);
  readonly quickViewMode = input<boolean>(false);
  readonly landscape = input<boolean>(false);
  readonly addToCart = output<Product>();
  readonly cardSelect = output<Product>();

  protected readonly hasRating = computed(() => {
    const rating = this.product().rating;
    return typeof rating === 'number' && Number.isFinite(rating) && rating > 0;
  });

  protected onCardSelect(event: Event): void {
    if (this.quickViewMode()) {
      event.preventDefault();
      this.cardSelect.emit(this.product());
    }
  }

  protected onAddToCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.addToCart.emit(this.product());
  }
}

