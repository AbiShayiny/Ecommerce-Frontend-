import { DecimalPipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PublicProductSummary } from '../../../core/api/public-products.service';
import { AuthService } from '../../../core/services/auth.service';
import { BuyerCartStore } from '../../../core/services/buyer-cart.store';
import { SavedProductsStore } from '../../../core/services/saved-products.store';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
})
export class ProductCardComponent {
  private readonly auth = inject(AuthService);
  private readonly cart = inject(BuyerCartStore);
  private readonly router = inject(Router);
  protected readonly saved = inject(SavedProductsStore);

  readonly product = input.required<PublicProductSummary>();
  readonly categoryName = input<string>('Electronics');
  readonly recommendationReason = input<string>('');
  readonly sponsored = input<boolean>(false);
  readonly quickViewMode = input<boolean>(false);
  readonly landscape = input<boolean>(false);
  readonly addToCart = output<PublicProductSummary>();
  readonly buyNow = output<PublicProductSummary>();
  readonly cardSelect = output<PublicProductSummary>();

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

  protected onBuyNow(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.auth.isBuyerSignedIn()) {
      this.auth.openGoogleSignIn();
      return;
    }
    if (!this.product().isInStock || this.cart.busy() || this.cart.status() !== 'ready' || !this.cart.cart()) return;
    this.cart.add(this.product().id, 1);
    this.buyNow.emit(this.product());
    void this.router.navigate(['/cart']);
  }

  protected onAddToCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.auth.isBuyerSignedIn()) {
      if (this.auth.session().status !== 'authenticated') this.auth.openGoogleSignIn();
      return;
    }
    if (!this.product().isInStock || this.cart.busy() || this.cart.status() !== 'ready' || !this.cart.cart()) return;
    this.cart.add(this.product().id, 1);
    this.addToCart.emit(this.product());
  }
  protected toggleSaved(event: Event): void {
    event.preventDefault(); event.stopPropagation();
    if (!this.auth.isBuyerSignedIn()) { this.auth.openGoogleSignIn(); return; }
    this.saved.toggle(this.product().id);
  }
}
