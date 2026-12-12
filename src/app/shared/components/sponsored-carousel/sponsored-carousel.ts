import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { ProductCardComponent } from '../product-card/product-card';
import { SponsoredPromotionsApi, PublicSponsoredProduct } from '../../../core/api/sponsored-promotions.api';
import { PublicProductSummary } from '../../../core/api/public-products.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { QuickViewCartAction } from '../product-quick-view-modal/product-quick-view-modal';

@Component({
  selector: 'app-sponsored-carousel',
  standalone: true,
  imports: [ProductCardComponent],
  templateUrl: './sponsored-carousel.html',
  styleUrl: './sponsored-carousel.scss',
})
export class SponsoredCarouselComponent {
  private readonly api = inject(SponsoredPromotionsApi, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  protected readonly status = signal<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  protected readonly items = signal<PublicSponsoredProduct[]>([]);
  readonly addToCart = output<QuickViewCartAction>();
  readonly buyNow = output<QuickViewCartAction>();

  constructor() {
    if (!this.api) return;
    this.status.set('loading');
    this.api.public().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: items => { this.items.set(items); this.status.set('loaded'); },
      error: () => this.status.set('error'),
    });
  }

  protected product(item: PublicSponsoredProduct): PublicProductSummary {
    return { id: item.productId, name: item.name, brand: item.brand, categoryId: 0, price: item.price, isInStock: item.isInStock, warrantyDurationMonths: item.warrantyDurationMonths, createdAt: item.startAtUtc, imageUrl: item.imageUrl };
  }

  protected add(product: PublicProductSummary): void { this.addToCart.emit({ product, quantity: 1 }); }
  protected buy(product: PublicProductSummary): void { this.buyNow.emit({ product, quantity: 1 }); }
}
