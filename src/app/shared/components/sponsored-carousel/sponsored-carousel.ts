import {
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { Product, SponsoredCarouselItem } from '../../../core/models';
import { SponsoredPromotionService } from '../../../core/services/sponsored-promotion.service';
import { ProductCardComponent } from '../product-card/product-card';
import {
  ProductQuickViewModalComponent,
  QuickViewCartAction,
} from '../product-quick-view-modal/product-quick-view-modal';

export interface SponsoredCarouselSlot {
  key: string;
  item: SponsoredCarouselItem;
  baseIndex: number;
  delta: number;
  isCenter: boolean;
  isVisible: boolean;
  transform: string;
  opacity: number;
  zIndex: number;
  brightness: number;
}

const SLIDES_PER_SECOND = 0.26;
const MIN_LOOP_SLOTS = 6;

@Component({
  selector: 'app-sponsored-carousel',
  standalone: true,
  imports: [ProductCardComponent, ProductQuickViewModalComponent],
  templateUrl: './sponsored-carousel.html',
  styleUrl: './sponsored-carousel.scss',
})
export class SponsoredCarouselComponent implements OnInit, OnDestroy {
  private readonly sponsoredService = inject(SponsoredPromotionService);

  readonly addToCart = output<QuickViewCartAction>();
  readonly buyNow = output<QuickViewCartAction>();

  protected readonly sponsoredItems = this.sponsoredService.activeSponsoredItems;
  protected readonly scrollPhase = signal<number>(0);
  protected readonly isHovered = signal<boolean>(false);
  protected readonly isTouching = signal<boolean>(false);
  protected readonly reducedMotion = signal<boolean>(false);
  protected readonly quickViewProduct = signal<Product | null>(null);

  protected readonly isPaused = computed(
    () =>
      this.isHovered() ||
      this.isTouching() ||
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

  protected readonly loopItems = computed(() => {
    const items = this.sponsoredItems();
    const len = items.length;
    if (len <= 1) {
      return items.map((item, idx) => ({
        key: `${item.promotion.id}-0-${idx}`,
        item,
        baseIndex: idx,
      }));
    }

    const repeats = Math.max(1, Math.ceil(MIN_LOOP_SLOTS / len));
    const slots: { key: string; item: SponsoredCarouselItem; baseIndex: number }[] = [];
    for (let r = 0; r < repeats; r++) {
      for (let i = 0; i < len; i++) {
        slots.push({
          key: `${items[i].promotion.id}-r${r}-i${i}`,
          item: items[i],
          baseIndex: i,
        });
      }
    }
    return slots;
  });

  protected readonly renderedSlots = computed<SponsoredCarouselSlot[]>(() => {
    const slots = this.loopItems();
    const total = slots.length;
    if (total === 0) return [];
    if (total === 1) {
      return [
        {
          ...slots[0],
          delta: 0,
          isCenter: true,
          isVisible: true,
          transform: 'translate3d(-50%, 0, 0) scale(1)',
          opacity: 1,
          zIndex: 20,
          brightness: 1,
        },
      ];
    }

    const phase = ((this.scrollPhase() % total) + total) % total;
    const half = total / 2;

    return slots.map((slot, index) => {
      let delta = index - phase;
      if (delta > half) delta -= total;
      if (delta < -half) delta += total;

      const absDelta = Math.abs(delta);
      const isVisible = absDelta <= 2.35;
      const scale = Math.max(0.78, 1.04 - absDelta * 0.14);
      const rotateY = Math.max(-18, Math.min(18, -delta * 10));
      const translateZ = -absDelta * 70;
      const opacity = isVisible ? Math.max(0, Math.min(1, 1.05 - absDelta * 0.32)) : 0;
      const brightness = Math.max(0.84, 1.02 - absDelta * 0.09);
      const zIndex = Math.max(1, Math.round(20 - absDelta * 6));

      return {
        ...slot,
        delta,
        isCenter: absDelta < 0.45,
        isVisible,
        transform: `translate3d(calc(-50% + ${delta} * var(--carousel-step)), 0, ${translateZ.toFixed(1)}px) scale(${scale.toFixed(3)}) rotateY(${rotateY.toFixed(2)}deg)`,
        opacity: Number(opacity.toFixed(3)),
        zIndex,
        brightness: Number(brightness.toFixed(3)),
      };
    });
  });

  private rafId: number | null = null;
  private lastTimestamp: number | null = null;
  private touchStartX: number | null = null;
  private touchStartPhase = 0;
  private motionQuery: MediaQueryList | null = null;
  private readonly onMotionChange = (event: MediaQueryListEvent) => {
    this.reducedMotion.set(event.matches);
  };

  ngOnInit(): void {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion.set(this.motionQuery.matches);
      this.motionQuery.addEventListener?.('change', this.onMotionChange);
    }
    this.startLoop();
  }

  ngOnDestroy(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.motionQuery?.removeEventListener?.('change', this.onMotionChange);
  }

  protected onMouseEnter(): void {
    this.isHovered.set(true);
  }

  protected onMouseLeave(): void {
    this.isHovered.set(false);
  }

  protected onTouchStart(event: TouchEvent): void {
    if (this.sponsoredItems().length <= 1 || event.touches.length === 0) return;
    this.isTouching.set(true);
    this.touchStartX = event.touches[0].clientX;
    this.touchStartPhase = this.scrollPhase();
  }

  protected onTouchMove(event: TouchEvent): void {
    if (this.touchStartX === null || event.touches.length === 0) return;
    const dx = event.touches[0].clientX - this.touchStartX;
    const total = this.loopItems().length;
    if (total <= 1) return;
    const phaseShift = -dx / 240;
    this.scrollPhase.set(((this.touchStartPhase + phaseShift) % total + total) % total);
  }

  protected onTouchEnd(): void {
    this.touchStartX = null;
    this.isTouching.set(false);
  }

  protected prev(): void {
    const total = this.loopItems().length;
    if (total <= 1) return;
    this.scrollPhase.update((p) => (Math.round(p - 1) + total) % total);
  }

  protected next(): void {
    const total = this.loopItems().length;
    if (total <= 1) return;
    this.scrollPhase.update((p) => (Math.round(p + 1) + total) % total);
  }

  protected goTo(index: number): void {
    const total = this.loopItems().length;
    if (total <= 1) return;
    this.scrollPhase.set(((index % total) + total) % total);
  }

  protected openQuickView(product: Product): void {
    this.quickViewProduct.set(product);
  }

  protected closeQuickView(): void {
    this.quickViewProduct.set(null);
  }

  protected onCardAddToCart(product: Product): void {
    this.addToCart.emit({ product, quantity: 1 });
  }

  protected onModalAddToCart(action: QuickViewCartAction): void {
    this.addToCart.emit(action);
    this.closeQuickView();
  }

  protected onModalBuyNow(action: QuickViewCartAction): void {
    this.buyNow.emit(action);
    this.closeQuickView();
  }

  private startLoop(): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    const tick = (timestamp: number) => {
      if (this.lastTimestamp !== null && !this.isPaused()) {
        const dtSeconds = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
        const total = this.loopItems().length;
        if (total > 1) {
          this.scrollPhase.update((p) => (p + dtSeconds * SLIDES_PER_SECOND) % total);
        }
      }
      this.lastTimestamp = timestamp;
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
