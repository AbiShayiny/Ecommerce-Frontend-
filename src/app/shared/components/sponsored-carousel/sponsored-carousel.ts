import { DecimalPipe } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  NgZone,
  OnDestroy,
  OnInit,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Product } from '../../../core/models';
import { SponsoredPromotionService } from '../../../core/services/sponsored-promotion.service';
import { ProductCardActionsComponent } from '../product-card-actions/product-card-actions';
import {
  ProductQuickViewModalComponent,
  QuickViewCartAction,
} from '../product-quick-view-modal/product-quick-view-modal';
import { ArcCardFrame, ArcGalleryWebGL, computeArcCardFrames } from './arc-gallery-webgl';

const AUTO_SCROLL_SPEED = 0.28; // slides per second

@Component({
  selector: 'app-sponsored-carousel',
  standalone: true,
  imports: [DecimalPipe, RouterLink, ProductQuickViewModalComponent, ProductCardActionsComponent],
  templateUrl: './sponsored-carousel.html',
  styleUrl: './sponsored-carousel.scss',
})
export class SponsoredCarouselComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly sponsoredService = inject(SponsoredPromotionService);
  private readonly ngZone = inject(NgZone);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);

  private readonly arcCanvas = viewChild<ElementRef<HTMLCanvasElement>>('arcCanvas');
  private readonly arcStage = viewChild<ElementRef<HTMLElement>>('arcStage');
  private readonly cardEls = viewChildren<ElementRef<HTMLElement>>('arcCard');

  readonly addToCart = output<QuickViewCartAction>();
  readonly buyNow = output<QuickViewCartAction>();

  protected readonly sponsoredItems = this.sponsoredService.activeSponsoredItems;
  protected readonly scrollPhase = signal<number>(0);
  protected readonly isHovered = signal<boolean>(false);
  protected readonly isDragging = signal<boolean>(false);
  protected readonly isTabHidden = signal<boolean>(false);
  protected readonly reducedMotion = signal<boolean>(false);
  protected readonly webglSupported = signal<boolean>(false);
  protected readonly quickViewProduct = signal<Product | null>(null);

  protected readonly isPaused = computed(
    () =>
      this.isHovered() ||
      this.isDragging() ||
      this.isTabHidden() ||
      this.quickViewProduct() !== null ||
      this.reducedMotion() ||
      this.sponsoredItems().length <= 1,
  );

  protected readonly activeIndex = computed(() => {
    const len = this.sponsoredItems().length;
    if (len === 0) return 0;
    const rounded = Math.round(this.scrollPhase()) % len;
    return (rounded + len) % len;
  });

  protected readonly cardFrames = computed<ArcCardFrame[]>(() => {
    const items = this.sponsoredItems();
    const { cardW, cardH, mediaH } = this.getCardDimensions();
    return computeArcCardFrames(
      items.length,
      this.scrollPhase(),
      this.stageWidth,
      this.stageHeight,
      cardW,
      cardH,
      mediaH,
    );
  });

  private webgl = new ArcGalleryWebGL();
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private lastTimestamp: number | null = null;
  private velocity = 0;
  private dragStartX: number | null = null;
  private dragStartPhase = 0;
  private dragMoved = false;
  private lastActiveNotified = -1;
  private stageWidth = 860;
  private stageHeight = 360;
  private motionQuery: MediaQueryList | null = null;

  private readonly onMotionChange = (event: MediaQueryListEvent) => {
    this.reducedMotion.set(event.matches);
  };

  private readonly onVisibilityChange = () => {
    if (typeof document !== 'undefined') {
      this.isTabHidden.set(document.hidden);
    }
  };

  constructor() {
    effect(() => {
      const items = this.sponsoredItems();
      if (this.webglSupported()) {
        this.webgl.syncProducts(items.map((i) => i.product));
      }
    });
  }

  ngOnInit(): void {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion.set(this.motionQuery.matches);
      this.motionQuery.addEventListener?.('change', this.onMotionChange);
    }
    if (typeof document !== 'undefined') {
      this.isTabHidden.set(document.hidden);
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  ngAfterViewInit(): void {
    const canvas = this.arcCanvas()?.nativeElement;
    const stage = this.arcStage()?.nativeElement;
    if (stage) {
      this.stageWidth = stage.clientWidth || 860;
      this.stageHeight = stage.clientHeight || 360;
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver((entries) => {
          const rect = entries[0]?.contentRect;
          if (rect) {
            this.stageWidth = rect.width;
            this.stageHeight = rect.height;
            this.syncRenderFrame();
          }
        });
        this.resizeObserver.observe(stage);
      }
    }
    if (canvas) {
      const ok = this.webgl.init(canvas);
      this.webglSupported.set(ok);
      if (ok) {
        this.webgl.syncProducts(this.sponsoredItems().map((i) => i.product));
      }
    }
    this.syncRenderFrame();
    this.startLoop();
  }

  ngOnDestroy(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.webgl.destroy();
    this.motionQuery?.removeEventListener?.('change', this.onMotionChange);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  protected onMouseEnter(): void {
    this.isHovered.set(true);
  }

  protected onMouseLeave(): void {
    this.isHovered.set(false);
    this.onPointerEnd();
  }

  protected onPointerDown(event: PointerEvent): void {
    if ((event.target as HTMLElement)?.closest('button, a')) return;
    if (this.sponsoredItems().length <= 1) return;
    this.isDragging.set(true);
    this.dragStartX = event.clientX;
    this.dragStartPhase = this.scrollPhase();
    this.dragMoved = false;
    this.velocity = 0;
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.dragStartX === null) return;
    const dx = event.clientX - this.dragStartX;
    if (Math.abs(dx) > 6) this.dragMoved = true;
    const total = this.sponsoredItems().length;
    if (total <= 1) return;
    const nextPhase = (((this.dragStartPhase - dx / 250) % total) + total) % total;
    this.velocity = (nextPhase - this.scrollPhase()) * 0.5;
    this.scrollPhase.set(nextPhase);
    this.syncRenderFrame();
  }

  protected onPointerEnd(): void {
    this.dragStartX = null;
    this.isDragging.set(false);
  }

  protected onWheel(event: WheelEvent): void {
    const total = this.sponsoredItems().length;
    if (total <= 1) return;
    const horizontalDelta =
      Math.abs(event.deltaX) > Math.abs(event.deltaY)
        ? event.deltaX
        : event.shiftKey
          ? event.deltaY
          : 0;
    if (horizontalDelta === 0) return;

    event.preventDefault();
    this.scrollPhase.update((p) => (((p + horizontalDelta / 260) % total) + total) % total);
    this.syncRenderFrame();
  }

  protected prev(): void {
    const total = this.sponsoredItems().length;
    if (total <= 1) return;
    this.scrollPhase.update((p) => (Math.round(p - 1) + total) % total);
    this.syncRenderFrame();
  }

  protected next(): void {
    const total = this.sponsoredItems().length;
    if (total <= 1) return;
    this.scrollPhase.update((p) => (Math.round(p + 1) + total) % total);
    this.syncRenderFrame();
  }

  protected goTo(index: number): void {
    const total = this.sponsoredItems().length;
    if (total <= 1) return;
    this.scrollPhase.set(((index % total) + total) % total);
    this.syncRenderFrame();
  }

  protected onCardContainerClick(event: Event, index: number, product: Product): void {
    if (this.dragMoved) {
      this.dragMoved = false;
      return;
    }
    if ((event.target as HTMLElement)?.closest('button, a')) return;
    if (index === this.activeIndex()) {
      void this.router.navigate(['/products', product.id]);
    } else {
      this.goTo(index);
    }
  }

  protected onQuickViewClick(event: Event, product: Product): void {
    event.stopPropagation();
    this.openQuickView(product);
  }

  protected onAddToCartClick(event: Event, product: Product): void {
    event.stopPropagation();
    this.addToCart.emit({ product, quantity: 1 });
  }

  protected onBuyNowClick(event: Event, product: Product): void {
    event.stopPropagation();
    this.buyNow.emit({ product, quantity: 1 });
  }

  protected onFallbackImageError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img) {
      img.style.display = 'none';
    }
  }

  protected openQuickView(product: Product): void {
    this.quickViewProduct.set(product);
  }

  protected closeQuickView(): void {
    this.quickViewProduct.set(null);
  }

  protected onModalAddToCart(action: QuickViewCartAction): void {
    this.addToCart.emit(action);
  }

  protected onModalBuyNow(action: QuickViewCartAction): void {
    this.buyNow.emit(action);
    this.closeQuickView();
  }

  private getCardDimensions(): { cardW: number; cardH: number; mediaH: number } {
    const w = this.stageWidth || 860;
    const cardW = w < 640 ? Math.min(256, Math.max(210, w - 76)) : 276;
    const mediaH = w < 640 ? 142 : 168;
    const cardH = mediaH + 148;
    return { cardW, cardH, mediaH };
  }

  private syncRenderFrame(): void {
    const items = this.sponsoredItems();
    if (items.length === 0) return;

    const { cardW, cardH, mediaH } = this.getCardDimensions();
    const frames = computeArcCardFrames(
      items.length,
      this.scrollPhase(),
      this.stageWidth,
      this.stageHeight,
      cardW,
      cardH,
      mediaH,
    );

    if (this.webglSupported()) {
      const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
      this.webgl.render(
        this.stageWidth,
        this.stageHeight,
        dpr,
        items.map((i) => i.product),
        frames,
        cardW,
        mediaH,
      );
    }

    const els = this.cardEls();
    for (let i = 0; i < frames.length; i++) {
      const el = els[i]?.nativeElement;
      const f = frames[i];
      if (!el || !f) continue;

      const tx = f.x - cardW * 0.5;
      const ty = f.cardCenterY - cardH * 0.5;
      el.style.width = `${cardW}px`;
      el.style.height = `${cardH}px`;
      el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${f.scale.toFixed(3)}) rotateY(${f.tiltYDeg.toFixed(2)}deg)`;
      el.style.opacity = String(Number(f.alpha.toFixed(3)));
      el.style.zIndex = String(f.zIndex);
      el.style.pointerEvents = f.isVisible ? 'auto' : 'none';
    }
  }

  private startLoop(): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    this.ngZone.runOutsideAngular(() => {
      const tick = (timestamp: number) => {
        const total = this.sponsoredItems().length;
        if (this.lastTimestamp !== null && total > 1) {
          const dt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
          if (!this.isPaused()) {
            this.scrollPhase.set((this.scrollPhase() + dt * AUTO_SCROLL_SPEED) % total);
          } else if (!this.isDragging() && Math.abs(this.velocity) > 0.001) {
            this.scrollPhase.set((((this.scrollPhase() + this.velocity) % total) + total) % total);
            this.velocity *= 0.9;
          }
        }
        this.lastTimestamp = timestamp;
        this.syncRenderFrame();

        const currentActive = this.activeIndex();
        if (currentActive !== this.lastActiveNotified) {
          this.lastActiveNotified = currentActive;
          this.ngZone.run(() => this.cdr.markForCheck());
        }

        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }
}
