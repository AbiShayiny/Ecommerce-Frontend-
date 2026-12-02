import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../../core/services/auth.service';
import { CatalogService } from '../../../../core/services/catalog.service';
import { SponsoredPromotionService } from '../../../../core/services/sponsored-promotion.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-supplier-promote-product',
  standalone: true,
  imports: [DecimalPipe, FormsModule, StatusBadgeComponent, EmptyStateComponent],
  templateUrl: './promote-product.html',
  styleUrl: './promote-product.scss',
})
export class SupplierPromoteProductComponent {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  protected readonly sponsoredService = inject(SponsoredPromotionService);

  protected readonly selectedProductId = signal<string>('');
  protected readonly selectedPlanId = signal<string>(this.sponsoredService.plans()[0]?.id ?? '');
  protected readonly payingPromotionId = signal<string | null>(null);
  protected readonly paymentMethod = signal<string>('Merchant QR / Bank Transfer');
  protected readonly paymentReference = signal<string>('');
  protected readonly paymentReceiptName = signal<string>('');
  protected readonly feedback = signal<{ ok: boolean; text: string } | null>(null);

  protected readonly supplier = this.auth.currentSupplier;

  protected readonly eligibleProducts = computed(() => {
    const supId = this.supplier()?.id;
    if (!supId) return [];
    return this.sponsoredService.getEligibleProductsForSupplier(supId);
  });

  protected readonly selectedPlan = computed(() =>
    this.sponsoredService.plans().find((p) => p.id === this.selectedPlanId()),
  );

  protected readonly myPromotions = computed(() => {
    const supId = this.supplier()?.id;
    if (!supId) return [];
    return this.sponsoredService.getSupplierPromotions(supId);
  });

  protected readonly payingPromotion = computed(() => {
    const id = this.payingPromotionId();
    if (!id) return undefined;
    return this.myPromotions().find((p) => p.id === id);
  });

  protected getProductName(productId: string): string {
    return this.catalog.getProductById(productId)?.name ?? 'Electronics Product';
  }

  protected submitRequest(): void {
    const productId = this.selectedProductId() || this.eligibleProducts()[0]?.id || '';
    const planId = this.selectedPlanId();

    if (!productId) {
      this.feedback.set({ ok: false, text: 'No eligible approved electronics product selected.' });
      return;
    }

    const result = this.sponsoredService.createPromotionRequest(productId, planId);
    this.feedback.set({ ok: result.ok, text: result.message });
    if (result.ok && result.promotion) {
      this.payingPromotionId.set(result.promotion.id);
      this.paymentReference.set('');
      this.paymentReceiptName.set('');
    }
  }

  protected openPaymentForm(promotionId: string): void {
    this.payingPromotionId.set(promotionId);
    this.paymentReference.set('');
    this.paymentReceiptName.set('');
    this.feedback.set(null);
  }

  protected closePaymentForm(): void {
    this.payingPromotionId.set(null);
  }

  protected onReceiptSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.paymentReceiptName.set(file ? file.name : '');
  }

  protected submitPayment(): void {
    const promoId = this.payingPromotionId();
    if (!promoId) return;

    const result = this.sponsoredService.submitPromotionPayment(promoId, {
      paymentMethod: this.paymentMethod(),
      paymentReference: this.paymentReference(),
      paymentReceiptName: this.paymentReceiptName(),
    });
    this.feedback.set({ ok: result.ok, text: result.message });
    if (result.ok) {
      this.payingPromotionId.set(null);
      this.paymentReference.set('');
      this.paymentReceiptName.set('');
    }
  }
}

