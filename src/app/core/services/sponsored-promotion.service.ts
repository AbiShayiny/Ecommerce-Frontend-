import { Injectable, computed, inject, signal } from '@angular/core';
import {
  MOCK_PROMOTION_PLANS,
  MOCK_SPONSORED_PROMOTIONS,
} from '../data/mock-data';
import {
  Product,
  PromotionPaymentSubmission,
  PromotionPlan,
  PromotionStatus,
  SponsoredCarouselItem,
  SponsoredPromotion,
} from '../models';
import { AuthService } from './auth.service';
import { CatalogService } from './catalog.service';
import { PortalService } from './portal.service';
import { SponsoredPaymentGatewayService } from './sponsored-payment-gateway.service';

export interface PromotionActionResult {
  ok: boolean;
  message: string;
  promotion?: SponsoredPromotion;
}

@Injectable({ providedIn: 'root' })
export class SponsoredPromotionService {
  private readonly catalog = inject(CatalogService);
  private readonly auth = inject(AuthService);
  private readonly portal = inject(PortalService);
  private readonly paymentGateway = inject(SponsoredPaymentGatewayService);

  readonly plans = signal<PromotionPlan[]>([...MOCK_PROMOTION_PLANS]);
  readonly promotions = signal<SponsoredPromotion[]>([...MOCK_SPONSORED_PROMOTIONS]);

  /**
   * Returns only paid, payment-verified, admin-approved, date-active, and in-stock
   * sponsored products for the buyer Landing Page carousel.
   */
  readonly activeSponsoredItems = computed<SponsoredCarouselItem[]>(() => {
    const today = this.todayIso();
    const activeProducts = this.catalog.activeProducts();
    const productById = new Map(activeProducts.map((p) => [p.id, p]));

    return this.promotions()
      .filter((promo) => this.isPromotionCurrentlyActive(promo, today))
      .map((promo) => {
        const product = productById.get(promo.productId);
        if (!product || product.stock <= 0) {
          return null;
        }
        return { promotion: promo, product };
      })
      .filter((item): item is SponsoredCarouselItem => item !== null);
  });

  readonly activePromotions = computed(() => {
    const today = this.todayIso();
    return this.promotions().filter((p) => this.getEffectiveStatus(p, today) === 'Active');
  });

  readonly expiredPromotions = computed(() => {
    const today = this.todayIso();
    return this.promotions().filter((p) => this.getEffectiveStatus(p, today) === 'Expired');
  });

  readonly pendingReviewCount = computed(
    () =>
      this.promotions().filter(
        (p) => p.status === 'Payment Verification' || p.status === 'Pending Approval',
      ).length,
  );

  readonly verifiedPromotionRevenue = computed(() =>
    this.promotions()
      .filter((p) => p.paymentStatus === 'Verified')
      .reduce((sum, p) => sum + p.price, 0),
  );

  isProductEligibleForPromotion(product: Product | undefined, supplierId?: string): boolean {
    if (!product) return false;
    if (supplierId && product.supplierId !== supplierId) return false;
    if (!product.active) return false;
    if (product.approvalStatus === 'Pending' || product.approvalStatus === 'Rejected') return false;
    if (product.stock <= 0) return false;
    return true;
  }

  getEligibleProductsForSupplier(supplierId: string): Product[] {
    return this.catalog
      .products()
      .filter((p) => this.isProductEligibleForPromotion(p, supplierId));
  }

  getSupplierPromotions(supplierId: string): SponsoredPromotion[] {
    const today = this.todayIso();
    return this.promotions()
      .filter((p) => p.supplierId === supplierId)
      .map((p) => ({ ...p, status: this.getEffectiveStatus(p, today) }));
  }

  getAllPromotions(): SponsoredPromotion[] {
    const today = this.todayIso();
    return this.promotions().map((p) => ({ ...p, status: this.getEffectiveStatus(p, today) }));
  }

  getEffectiveStatus(promo: SponsoredPromotion, referenceDate = this.todayIso()): PromotionStatus {
    if (promo.status === 'Active' && promo.endDate && promo.endDate < referenceDate) {
      return 'Expired';
    }
    return promo.status;
  }

  isPromotionCurrentlyActive(promo: SponsoredPromotion, referenceDate = this.todayIso()): boolean {
    if (promo.status !== 'Active') return false;
    if (promo.paymentStatus !== 'Verified') return false;
    if (!promo.startDate || !promo.endDate) return false;
    return promo.startDate <= referenceDate && promo.endDate >= referenceDate;
  }

  isProductSponsored(productId: string): boolean {
    return this.activeSponsoredItems().some((item) => item.product.id === productId);
  }

  createPromotionRequest(productId: string, planId: string): PromotionActionResult {
    const supplier = this.auth.currentSupplier();
    if (!supplier || !this.auth.isApprovedSupplier()) {
      return { ok: false, message: 'Only approved suppliers can request sponsored promotions.' };
    }

    const product = this.catalog.getProductById(productId);
    if (!this.isProductEligibleForPromotion(product, supplier.id)) {
      return {
        ok: false,
        message: 'Only your approved, active, in-stock electronics products are eligible.',
      };
    }

    const plan = this.plans().find((pl) => pl.id === planId);
    if (!plan) {
      return { ok: false, message: 'Please select a valid promotion plan.' };
    }

    const hasOpenPromo = this.promotions().some(
      (p) =>
        p.productId === productId &&
        p.supplierId === supplier.id &&
        ['Pending Payment', 'Payment Verification', 'Pending Approval', 'Active'].includes(
          this.getEffectiveStatus(p),
        ),
    );
    if (hasOpenPromo) {
      return {
        ok: false,
        message: 'This product already has an active or pending promotion request.',
      };
    }

    const created: SponsoredPromotion = {
      id: `promo-${Date.now()}`,
      productId: product!.id,
      supplierId: supplier.id,
      supplierName: supplier.businessName,
      planId: plan.id,
      planName: plan.name,
      durationDays: plan.durationDays,
      price: plan.price,
      paymentStatus: 'Unpaid',
      status: 'Pending Payment',
      requestedAt: this.todayIso(),
    };

    this.promotions.update((list) => [created, ...list]);
    return {
      ok: true,
      message: 'Promotion request created. Please submit payment to proceed.',
      promotion: created,
    };
  }

  submitPromotionPayment(
    promotionId: string,
    submission: PromotionPaymentSubmission,
  ): PromotionActionResult {
    const supplier = this.auth.currentSupplier();
    if (!supplier || !this.auth.isApprovedSupplier()) {
      return { ok: false, message: 'Only approved suppliers can submit promotion payments.' };
    }

    const target = this.promotions().find((p) => p.id === promotionId);
    if (!target || target.supplierId !== supplier.id) {
      return { ok: false, message: 'Promotion record not found for your supplier account.' };
    }

    if (target.status !== 'Pending Payment') {
      return { ok: false, message: 'Payment can only be submitted for Pending Payment requests.' };
    }

    const reference = submission.paymentReference.trim();
    if (reference.length < 4) {
      return {
        ok: false,
        message: 'Enter a valid payment transaction reference (at least 4 characters).',
      };
    }

    let updated: SponsoredPromotion | undefined;
    this.promotions.update((list) =>
      list.map((p) => {
        if (p.id !== promotionId) return p;
        updated = {
          ...p,
          paymentMethod: submission.paymentMethod.trim() || 'Merchant QR / Bank Transfer',
          paymentReference: reference,
          paymentReceiptName: submission.paymentReceiptName?.trim() || undefined,
          paymentStatus: 'Submitted',
          status: 'Payment Verification',
        };
        return updated;
      }),
    );

    this.portal.addNotification({
      recipientRole: 'admin',
      title: 'Sponsored Promotion Payment Submitted',
      message: `${supplier.businessName} submitted payment (${reference}) for promotion review.`,
      type: 'info',
    });

    return {
      ok: true,
      message: 'Payment submitted for Admin verification. Promotion will remain inactive until verified and approved.',
      promotion: updated,
    };
  }

  verifyPayment(promotionId: string): PromotionActionResult {
    const admin = this.auth.currentAdmin();
    if (!admin || !this.auth.isAdminSignedIn()) {
      return { ok: false, message: 'Only an authorized Admin can verify promotion payments.' };
    }

    const target = this.promotions().find((p) => p.id === promotionId);
    if (!target) {
      return { ok: false, message: 'Promotion request not found.' };
    }

    const verification = this.paymentGateway.verifyPromotionPayment(target);
    if (!verification.verified) {
      this.promotions.update((list) =>
        list.map((p) =>
          p.id === promotionId ? { ...p, paymentStatus: 'Failed' } : p,
        ),
      );
      return { ok: false, message: verification.message };
    }

    let updated: SponsoredPromotion | undefined;
    this.promotions.update((list) =>
      list.map((p) => {
        if (p.id !== promotionId) return p;
        updated = {
          ...p,
          paymentStatus: 'Verified',
          paymentVerifiedAt: verification.verifiedAt ?? this.todayIso(),
          status: p.status === 'Payment Verification' ? 'Pending Approval' : p.status,
        };
        return updated;
      }),
    );

    return {
      ok: true,
      message: verification.message,
      promotion: updated,
    };
  }

  approvePromotion(promotionId: string): PromotionActionResult {
    const admin = this.auth.currentAdmin();
    if (!admin || !this.auth.isAdminSignedIn()) {
      return { ok: false, message: 'Only an authorized Admin can approve sponsored promotions.' };
    }

    const target = this.promotions().find((p) => p.id === promotionId);
    if (!target) {
      return { ok: false, message: 'Promotion request not found.' };
    }

    if (target.paymentStatus !== 'Verified') {
      return {
        ok: false,
        message: 'Promotion payment must be verified before Admin approval.',
      };
    }

    const product = this.catalog.getProductById(target.productId);
    if (!this.isProductEligibleForPromotion(product)) {
      return {
        ok: false,
        message: 'Product is not eligible (must be an approved, active, in-stock electronics product).',
      };
    }

    const startDate = this.todayIso();
    const endDate = this.addDaysIso(startDate, target.durationDays);
    let updated: SponsoredPromotion | undefined;

    this.promotions.update((list) =>
      list.map((p) => {
        if (p.id !== promotionId) return p;
        updated = {
          ...p,
          status: 'Active',
          startDate,
          endDate,
          reviewedByAdminId: admin.id,
          reviewedAt: startDate,
          rejectionReason: undefined,
        };
        return updated;
      }),
    );

    this.portal.addNotification({
      recipientRole: 'supplier',
      title: 'Sponsored Promotion Approved',
      message: `Your promotion for ${product!.name} is now Active (${startDate} to ${endDate}).`,
      type: 'success',
    });

    return {
      ok: true,
      message: `Promotion approved and activated from ${startDate} to ${endDate}.`,
      promotion: updated,
    };
  }

  rejectPromotion(promotionId: string, reason: string): PromotionActionResult {
    const admin = this.auth.currentAdmin();
    if (!admin || !this.auth.isAdminSignedIn()) {
      return { ok: false, message: 'Only an authorized Admin can reject sponsored promotions.' };
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      return { ok: false, message: 'Please provide a rejection reason.' };
    }

    const target = this.promotions().find((p) => p.id === promotionId);
    if (!target) {
      return { ok: false, message: 'Promotion request not found.' };
    }

    let updated: SponsoredPromotion | undefined;
    this.promotions.update((list) =>
      list.map((p) => {
        if (p.id !== promotionId) return p;
        updated = {
          ...p,
          status: 'Rejected',
          rejectionReason: trimmedReason,
          reviewedByAdminId: admin.id,
          reviewedAt: this.todayIso(),
        };
        return updated;
      }),
    );

    this.portal.addNotification({
      recipientRole: 'supplier',
      title: 'Sponsored Promotion Rejected',
      message: `Promotion ${promotionId} was rejected: ${trimmedReason}`,
      type: 'warning',
    });

    return {
      ok: true,
      message: 'Promotion request rejected.',
      promotion: updated,
    };
  }

  private todayIso(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private addDaysIso(startIso: string, days: number): string {
    const date = new Date(`${startIso}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }
}

