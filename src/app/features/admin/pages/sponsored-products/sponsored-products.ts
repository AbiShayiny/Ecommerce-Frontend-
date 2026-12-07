import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Product, SponsoredPromotion } from '../../../../core/models';
import { CatalogService } from '../../../../core/services/catalog.service';
import { SponsoredPromotionService } from '../../../../core/services/sponsored-promotion.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

type PromoFilter = 'all' | 'needs-action' | 'Active' | 'Expired' | 'Pending Payment' | 'Rejected';

@Component({
  selector: 'app-admin-sponsored-products',
  standalone: true,
  imports: [DecimalPipe, FormsModule, StatusBadgeComponent, EmptyStateComponent],
  templateUrl: './sponsored-products.html',
  styleUrl: './sponsored-products.scss',
})
export class AdminSponsoredProductsComponent {
  private readonly catalog = inject(CatalogService);
  protected readonly sponsoredService = inject(SponsoredPromotionService);

  protected readonly statusFilter = signal<PromoFilter>('all');
  protected readonly search = signal<string>('');
  protected readonly selectedPromotionId = signal<string | null>(null);
  protected readonly rejectionReason = signal<string>('');
  protected readonly feedback = signal<{ ok: boolean; text: string } | null>(null);

  protected readonly allPromotions = computed(() => this.sponsoredService.getAllPromotions());

  protected readonly filteredPromotions = computed(() => {
    const filter = this.statusFilter();
    const q = this.search().trim().toLowerCase();

    return this.allPromotions().filter((promo) => {
      if (filter === 'needs-action') {
        if (promo.status !== 'Payment Verification' && promo.status !== 'Pending Approval') {
          return false;
        }
      } else if (filter !== 'all' && promo.status !== filter) {
        return false;
      }

      if (q) {
        const prodName = this.getProduct(promo.productId)?.name ?? '';
        const text = `${promo.supplierName} ${prodName} ${promo.planName} ${promo.paymentReference ?? ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  });

  protected readonly selectedPromotion = computed(() => {
    const id = this.selectedPromotionId();
    if (!id) return null;
    return this.allPromotions().find((p) => p.id === id) ?? null;
  });

  protected readonly selectedProduct = computed(() => {
    const promo = this.selectedPromotion();
    if (!promo) return undefined;
    return this.getProduct(promo.productId);
  });

  protected readonly revenueByPlan = computed(() => {
    const verified = this.allPromotions().filter((p) => p.paymentStatus === 'Verified');
    return this.sponsoredService.plans().map((plan) => {
      const matches = verified.filter((p) => p.planId === plan.id);
      return {
        planName: plan.name,
        count: matches.length,
        revenue: matches.reduce((sum, p) => sum + p.price, 0),
      };
    });
  });

  protected getProduct(productId: string): Product | undefined {
    return this.catalog.getProductById(productId);
  }

  protected isProductEligible(product: Product | undefined): boolean {
    return this.sponsoredService.isProductEligibleForPromotion(product);
  }

  protected inspect(promo: SponsoredPromotion): void {
    this.selectedPromotionId.set(promo.id);
    this.rejectionReason.set(promo.rejectionReason ?? '');
    this.feedback.set(null);
  }

  protected verifyPayment(promoId: string): void {
    const result = this.sponsoredService.verifyPayment(promoId);
    this.feedback.set({ ok: result.ok, text: result.message });
  }

  protected approvePromotion(promoId: string): void {
    const result = this.sponsoredService.approvePromotion(promoId);
    this.feedback.set({ ok: result.ok, text: result.message });
  }

  protected rejectPromotion(promoId: string): void {
    const result = this.sponsoredService.rejectPromotion(promoId, this.rejectionReason());
    this.feedback.set({ ok: result.ok, text: result.message });
  }
}

