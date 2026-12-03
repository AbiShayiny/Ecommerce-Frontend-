import { DecimalPipe, DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  effect,
  HostListener,
  inject,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Product } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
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
export class ProductQuickViewModalComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);
  readonly product = input<Product | null>(null);
  readonly sponsored = input<boolean>(false);

  readonly closed = output<void>();
  readonly addToCart = output<QuickViewCartAction>();
  readonly buyNow = output<QuickViewCartAction>();

  protected readonly selectedImage = signal<string>('');
  protected readonly quantity = signal<number>(1);
  protected readonly addedFeedback = signal<string>('');

  protected readonly galleryImages = computed(() => {
    const prod = this.product();
    if (!prod) return [];
    return prod.gallery.length > 0 ? prod.gallery : [prod.imageUrl];
  });

  protected readonly specEntries = computed(() => {
    const prod = this.product();
    return prod ? Object.entries(prod.specs).slice(0, 4) : [];
  });

  private prevBodyOverflow: string | null = null;
  private prevHtmlOverflow: string | null = null;

  constructor() {
    effect(() => {
      const prod = this.product();
      this.selectedImage.set(prod?.imageUrl ?? '');
      this.quantity.set(1);
      this.addedFeedback.set('');

      if (prod) {
        this.lockBackgroundScroll();
      } else {
        this.restoreBackgroundScroll();
      }
    });
  }

  ngOnDestroy(): void {
    this.restoreBackgroundScroll();
  }

  private lockBackgroundScroll(): void {
    if (this.prevBodyOverflow === null) {
      this.prevBodyOverflow = this.document.body.style.overflow;
      this.prevHtmlOverflow = this.document.documentElement.style.overflow;
    }
    this.document.body.style.overflow = 'hidden';
    this.document.documentElement.style.overflow = 'hidden';
  }

  private restoreBackgroundScroll(): void {
    if (this.prevBodyOverflow !== null) {
      this.document.body.style.overflow = this.prevBodyOverflow;
      this.document.documentElement.style.overflow = this.prevHtmlOverflow ?? '';
      this.prevBodyOverflow = null;
      this.prevHtmlOverflow = null;
    }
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
    const qty = this.quantity();
    this.addToCart.emit({ product: prod, quantity: qty });
    if (this.auth.isBuyerSignedIn()) {
      const msg = `Added ${qty} × ${prod.name} to cart.`;
      this.addedFeedback.set(msg);
      setTimeout(() => {
        if (this.addedFeedback() === msg) {
          this.addedFeedback.set('');
        }
      }, 2500);
    }
  }

  protected onBuyNow(): void {
    const prod = this.product();
    if (!prod || prod.stock === 0) return;
    this.buyNow.emit({ product: prod, quantity: this.quantity() });
  }

  protected onViewDetails(): void {
    const prod = this.product();
    if (!prod) return;
    this.close();
    void this.router.navigate(['/products', prod.id]);
  }

  protected close(): void {
    this.closed.emit();
  }
}

