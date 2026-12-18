
import { DecimalPipe, DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, catchError, of } from 'rxjs';

import {
  PublicProductDetail,
  PublicProductsService,
} from '../../../core/api/public-products.service';
import { CardProduct, productApiId } from '../product-card/product-card';
import { AuthService } from '../../../core/services/auth.service';
import { BuyerCartStore } from '../../../core/services/buyer-cart.store';

export interface QuickViewCartAction {
  product: CardProduct;
  quantity: number;
}

type QuickViewState =
  | { status: 'empty' | 'loading' | 'error' }
  | { status: 'loaded'; product: PublicProductDetail };

@Component({
  selector: 'app-product-quick-view-modal',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './product-quick-view-modal.html',
  styleUrl: './product-quick-view-modal.scss',
})
export class ProductQuickViewModalComponent implements OnDestroy {
  private readonly api = inject(PublicProductsService);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(BuyerCartStore);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private request?: Subscription;
  private prevBodyOverflow: string | null = null;
  private prevHtmlOverflow: string | null = null;

  readonly product = input<CardProduct | null>(null);
  readonly sponsored = input<boolean>(false);

  readonly closed = output<void>();
  readonly addToCart = output<QuickViewCartAction>();
  readonly buyNow = output<QuickViewCartAction>();

  protected readonly state = signal<QuickViewState>({
    status: 'empty',
  });

  protected readonly selectedImage = signal<number | null>(null);
  protected readonly quantity = signal(1);
  protected readonly addedFeedback = signal('');
  protected readonly imageFailed = signal(false);
  protected readonly failedThumbnails = signal<ReadonlySet<number>>(new Set());

  protected readonly detail = computed(() => {
    const current = this.state();
    return current.status === 'loaded' ? current.product : null;
  });

  constructor() {
    effect(() => {
      const summary = this.product();

      this.request?.unsubscribe();
      this.selectedImage.set(null);
      this.quantity.set(1);
      this.addedFeedback.set('');
      this.imageFailed.set(false);
      this.failedThumbnails.set(new Set());

      if (!summary) {
        this.state.set({ status: 'empty' });
        this.restoreBackgroundScroll();
        return;
      }

      const productId = productApiId(summary.id);

      if (productId === null) {
        this.state.set({ status: 'error' });
        return;
      }

      this.state.set({ status: 'loading' });
      this.lockBackgroundScroll();

      this.request = this.api
        .detail(productId)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          catchError(() => of<PublicProductDetail | null>(null)),
        )
        .subscribe((product) => {
          if (!product) {
            this.state.set({ status: 'error' });
            return;
          }

          this.state.set({ status: 'loaded', product });

          const cover =
            product.images.find((image) => image.isCoverImage) ??
            product.images[0];

          this.selectedImage.set(cover?.id ?? null);
        });
    });
  }

  ngOnDestroy(): void {
    this.request?.unsubscribe();
    this.restoreBackgroundScroll();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.product()) {
      this.close();
    }
  }

  protected imageUrl(productId: number, imageId: number): string {
    return this.api.imageUrl(productId, imageId);
  }

  protected markThumbnailFailed(id: number): void {
    this.failedThumbnails.update(ids => new Set([...ids, id]));
  }

  protected selectImage(id: number): void {
    this.selectedImage.set(id);
    this.imageFailed.set(false);
  }

  protected decrementQty(): void {
    this.quantity.update((value) => Math.max(1, value - 1));
  }

  protected incrementQty(): void {
    if (this.detail()?.isInStock) {
      this.quantity.update((value) => value + 1);
    }
  }

  protected onAddToCart(): void {
    const product = this.product();
    const detail = this.detail();

    if (!product || !detail?.isInStock) {
      return;
    }

    if ('isInStock' in product) {
      if (!this.auth.isBuyerSignedIn()) { if (this.auth.session().status !== 'authenticated') this.auth.openGoogleSignIn(); return; }
      if (this.cart.busy() || this.cart.status() !== 'ready' || !this.cart.cart()) return;
      this.cart.add(detail.id, this.quantity());
    }
    this.addToCart.emit({
      product,
      quantity: this.quantity(),
    });

    this.addedFeedback.set('Cart update requested.');
  }

  protected onBuyNow(): void {
    const product = this.product();
    const detail = this.detail();

    if (!product || !detail?.isInStock) {
      return;
    }

    if ('isInStock' in product) {
      if (!this.auth.isBuyerSignedIn()) { if (this.auth.session().status !== 'authenticated') this.auth.openGoogleSignIn(); return; }
      if (this.cart.busy() || this.cart.status() !== 'ready' || !this.cart.cart()) return;
      this.cart.add(detail.id, this.quantity());
      this.close();
      void this.router.navigate(['/cart']);
    }
    this.buyNow.emit({
      product,
      quantity: this.quantity(),
    });
  }

  protected onViewDetails(): void {
    const product = this.product();

    if (!product) {
      return;
    }

    this.close();
    void this.router.navigate(['/products', product.id]);
  }

  protected close(): void {
    this.closed.emit();
  }

  private lockBackgroundScroll(): void {
    if (this.prevBodyOverflow === null) {
      this.prevBodyOverflow = this.document.body.style.overflow;
      this.prevHtmlOverflow =
        this.document.documentElement.style.overflow;
    }

    this.document.body.style.overflow = 'hidden';
    this.document.documentElement.style.overflow = 'hidden';
  }

  private restoreBackgroundScroll(): void {
    if (this.prevBodyOverflow !== null) {
      this.document.body.style.overflow = this.prevBodyOverflow;
      this.document.documentElement.style.overflow =
        this.prevHtmlOverflow ?? '';

      this.prevBodyOverflow = null;
      this.prevHtmlOverflow = null;
    }
  }
}
