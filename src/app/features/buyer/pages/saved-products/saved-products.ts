import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CardProduct, ProductCardComponent } from '../../../../shared/components/product-card/product-card';
import { ProductQuickViewModalComponent } from '../../../../shared/components/product-quick-view-modal/product-quick-view-modal';
import { SavedProductsStore } from '../../../../core/services/saved-products.store';
import { PublicProductSummary } from '../../../../core/api/public-products.service';

@Component({ selector: 'app-saved-products', standalone: true, imports: [RouterLink, ProductCardComponent, ProductQuickViewModalComponent], template: `
  <main class="container saved-products-page"><a routerLink="/products">← Continue shopping</a><h1>Saved products</h1>
  @if (store.status() === 'loading') { <p role="status">Loading saved products...</p> }
  @else if (store.status() === 'error') { <p role="alert">{{ store.error() }} <button type="button" (click)="store.load()">Retry</button></p> }
  @else if (!store.items().length) { <p role="status">You have no saved products yet.</p> }
  @else { <div class="product-grid">@for (item of products(); track item.id) { <app-product-card [product]="item" [categoryName]="item.brand || 'Electronics'" (quickView)="quickViewProduct.set($event)" /> }</div> }
  <app-product-quick-view-modal [product]="quickViewProduct()" (closed)="quickViewProduct.set(null)" />
  </main>
`})
export class SavedProductsComponent {
  protected readonly quickViewProduct = signal<CardProduct | null>(null);
  protected readonly store = inject(SavedProductsStore);
  protected readonly products = computed<PublicProductSummary[]>(() => this.store.items().map(item => ({
    id: item.productId, name: item.name, brand: item.brand, categoryId: 0, price: item.price,
    isInStock: item.isInStock, warrantyDurationMonths: item.warrantyDurationMonths,
    createdAt: item.savedAtUtc, imageUrl: item.imageUrl, averageRating: item.averageRating, reviewCount: item.reviewCount,
  })));
}
