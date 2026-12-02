import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, HostListener, input, output, signal } from '@angular/core';
import { Product } from '../../../core/models';
import { RatingStarsComponent } from '../rating-stars/rating-stars';

export interface QuickViewCartAction {
  product: Product;
  quantity: number;
}

@Component({
  selector: 'app-product-quick-view-modal',
  standalone: true,
  imports: [DecimalPipe, RatingStarsComponent],
  templateUrl: './product-quick-view-modal.html',
  styleUrl: './product-quick-view-modal.scss',
})
export class ProductQuickViewModalComponent {
  readonly product = input<Product | null>(null);
  readonly sponsored = input<boolean>(false);

  readonly closed = output<void>();
  readonly addToCart = output<QuickViewCartAction>();
  readonly buyNow = output<QuickViewCartAction>();

  protected readonly selectedImage = signal<string>('');
  protected readonly quantity = signal<number>(1);

  protected readonly galleryImages = computed(() => {
    const prod = this.product();
    if (!prod) return [];
    return prod.gallery.length > 0 ? prod.gallery : [prod.imageUrl];
  });

  protected readonly specEntries = computed(() => {
    const prod = this.product();
    return prod ? Object.entries(prod.specs) : [];
  });

  constructor() {
    effect(() => {
      const prod = this.product();
      this.selectedImage.set(prod?.imageUrl ?? '');
      this.quantity.set(1);
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.product()) {
      this.close();
    }
  }

  protected selectImage(url: string): void {
    this.selectedImage.set(url);
  }

  protected decrementQty(): void {
    this.quantity.update((q) => Math.max(1, q - 1));
  }

  protected incrementQty(): void {
    const max = this.product()?.stock ?? 1;
    this.quantity.update((q) => Math.min(max, q + 1));
  }

  protected onAddToCart(): void {
    const prod = this.product();
    if (!prod || prod.stock === 0) return;
    this.addToCart.emit({ product: prod, quantity: this.quantity() });
  }

  protected onBuyNow(): void {
    const prod = this.product();
    if (!prod || prod.stock === 0) return;
    this.buyNow.emit({ product: prod, quantity: this.quantity() });
  }

  protected close(): void {
    this.closed.emit();
  }
}

