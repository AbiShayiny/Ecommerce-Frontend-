import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Product } from '../models';
import { AuthService } from './auth.service';
import { CatalogService } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);

  readonly productIds = signal<string[]>([]);

  readonly wishlistProducts = computed<Product[]>(() => {
    const ids = this.productIds();
    if (ids.length === 0) return [];
    const activeMap = new Map(this.catalog.activeProducts().map((p) => [p.id, p]));
    return ids
      .map((id) => activeMap.get(id))
      .filter((p): p is Product => p !== undefined);
  });

  readonly count = computed(() => this.wishlistProducts().length);

  constructor() {
    effect(() => {
      const buyer = this.auth.currentBuyer();
      if (!buyer) {
        this.productIds.set([]);
        return;
      }
      this.productIds.set(this.loadForBuyer(buyer.email));
    });
  }

  isWishlisted(productId: string): boolean {
    return this.productIds().includes(productId);
  }

  toggleWishlist(product: Product): void {
    if (!this.auth.isBuyerSignedIn()) {
      this.auth.openGoogleSignIn(() => {
        this.toggleProductId(product.id);
      });
      return;
    }
    this.toggleProductId(product.id);
  }

  removeFromWishlist(productId: string): void {
    const buyer = this.auth.currentBuyer();
    if (!buyer) return;
    const next = this.productIds().filter((id) => id !== productId);
    this.productIds.set(next);
    this.saveForBuyer(buyer.email, next);
  }

  private toggleProductId(productId: string): void {
    const buyer = this.auth.currentBuyer();
    if (!buyer) return;
    const current = this.productIds();
    const exists = current.includes(productId);
    const next = exists ? current.filter((id) => id !== productId) : [productId, ...current];
    this.productIds.set(next);
    this.saveForBuyer(buyer.email, next);
  }

  private storageKey(email: string): string {
    return `bidlify_wishlist_${email.trim().toLowerCase()}`;
  }

  private loadForBuyer(email: string): string[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(this.storageKey(email));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  }

  private saveForBuyer(email: string, ids: string[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.storageKey(email), JSON.stringify(ids));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }
}

