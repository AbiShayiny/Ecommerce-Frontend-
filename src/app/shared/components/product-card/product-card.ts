
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Product } from '../../../core/models';
import { PublicProductSummary } from '../../../core/api/public-products.service';

export type CardProduct = Product | PublicProductSummary;
export function productApiId(id: string | number): number | null {
  if (typeof id === 'string' && !/^[1-9]\d*$/.test(id)) return null;
  const value = typeof id === 'number' ? id : Number(id);
  return Number.isSafeInteger(value) && value > 0 && value <= 2147483647 ? value : null;
}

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

  readonly product = input.required<CardProduct>();
  protected readonly failedImageUrl = signal<string | null>(null);
  protected readonly imageAvailable = computed(() => !!this.product().imageUrl && this.product().imageUrl !== this.failedImageUrl());
  readonly categoryName = input<string>('Electronics');
  readonly recommendationReason = input<string>('');
  readonly sponsored = input<boolean>(false);
  readonly quickViewMode = input<boolean>(false);
  readonly landscape = input<boolean>(false);
  readonly externalBuyNow = input<boolean>(false);

  readonly addToCart = output<CardProduct>();
  readonly buyNow = output<CardProduct>();
  readonly quickView = output<CardProduct>();
  readonly cardSelect = output<CardProduct>();

  protected apiId(): number | null { return productApiId(this.product().id); }
  protected inStock(): boolean { const p = this.product(); return 'isInStock' in p ? p.isInStock : p.stock > 0; }
  protected warranty(): string { const p = this.product(); return 'warrantyDurationMonths' in p ? `Warranty ${p.warrantyDurationMonths} months` : p.warranty || 'Warranty information unavailable'; }
  protected rating(): number | null { const p = this.product(); return 'isInStock' in p ? p.averageRating ?? null : p.rating; }
  protected oldPrice(): number | undefined { const p = this.product(); return 'stock' in p ? p.originalPrice : undefined; }
  protected isSaved(): boolean { const id = this.apiId(); return id !== null && this.saved.isSaved(id); }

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

  protected onQuickView(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.quickView.emit(this.product());
  }

  protected onAddToCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const product = this.product();

    if (!this.auth.isBuyerSignedIn()) {
      if (this.auth.session().status !== 'authenticated') {
        this.auth.openGoogleSignIn();
      }
      return;
    }

    if (
      !this.inStock() ||
      this.cart.busy() ||
      this.cart.status() !== 'ready' ||
      !this.cart.cart()
    ) {
      return;
    }

    const id = this.apiId();
    if (id === null) return;
    if ('stock' in product || this.externalBuyNow()) { this.addToCart.emit(product); return; }
    this.cart.add(id, 1);
    this.addToCart.emit(product);
  }

  protected onBuyNow(event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const product = this.product();

    if (!this.inStock() || this.apiId() === null) return;

    if (this.externalBuyNow()) {
      this.buyNow.emit(product);
      return;
    }

    if (!this.auth.isBuyerSignedIn()) {
      this.auth.openGoogleSignIn();
      return;
    }

    if (
      this.cart.busy() ||
      this.cart.status() !== 'ready' ||
      !this.cart.cart()
    ) {
      return;
    }

    const id = this.apiId();
    if (id === null) return;
    this.cart.add(id, 1);
    void this.router.navigate(['/cart']);
  }

  protected onBid(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const product = this.product();
    const id = this.apiId();
    if (!('isInStock' in product) || id === null) return;
    const open = () => { if (this.auth.isBuyerSignedIn()) void this.router.navigate(['/bidding'], { queryParams: { productId: id } }); };
    if (this.auth.isBuyerSignedIn()) open();
    else if (this.auth.session().status !== 'authenticated') this.auth.openGoogleSignIn(open);
  }

  protected toggleSaved(event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (!this.auth.isBuyerSignedIn()) {
      this.auth.openGoogleSignIn();
      return;
    }

    const id = this.apiId();
    if (id !== null) this.saved.toggle(id);
  }
}
