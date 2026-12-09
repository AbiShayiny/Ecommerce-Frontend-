import { Injectable, inject, signal } from '@angular/core';
import { MOCK_ADVERTISEMENTS } from '../data/mock-data';
import {
  AdvertisementAnalytics,
  AdvertisementCampaign,
  AdvertisementPlacement,
  AdvertisementStatus,
  CreateAdvertisementInput,
  Product,
} from '../models';
import { AuthService } from './auth.service';
import { CatalogService } from './catalog.service';
import { PortalService } from './portal.service';
import { SponsoredPromotionService } from './sponsored-promotion.service';

export interface AdvertisementActionResult {
  ok: boolean;
  message: string;
  campaign?: AdvertisementCampaign;
}

@Injectable({ providedIn: 'root' })
export class AdvertisementService {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly portal = inject(PortalService);
  private readonly sponsoredService = inject(SponsoredPromotionService);

  /**
   * Frontend demonstration store backed by MOCK_ADVERTISEMENTS
   * until backend advertisement & payment APIs are wired.
   */
  readonly campaigns = signal<AdvertisementCampaign[]>([...MOCK_ADVERTISEMENTS]);

  getEligibleProductsForSupplier(supplierId: string): Product[] {
    return this.sponsoredService.getEligibleProductsForSupplier(supplierId);
  }

  getSupplierCampaigns(supplierId: string): AdvertisementCampaign[] {
    const today = this.todayIso();
    return this.campaigns()
      .filter((c) => c.supplierId === supplierId)
      .map((c) => ({ ...c, status: this.getEffectiveStatus(c, today) }));
  }

  getSupplierCampaignById(id: string, supplierId: string): AdvertisementCampaign | undefined {
    const campaign = this.campaigns().find((c) => c.id === id && c.supplierId === supplierId);
    if (!campaign) return undefined;
    return { ...campaign, status: this.getEffectiveStatus(campaign, this.todayIso()) };
  }

  getEffectiveStatus(
    campaign: AdvertisementCampaign,
    referenceDate = this.todayIso(),
  ): AdvertisementStatus {
    if (
      campaign.status === 'Draft' ||
      campaign.status === 'Pending Approval' ||
      campaign.status === 'Rejected' ||
      campaign.status === 'Paused' ||
      campaign.status === 'Expired'
    ) {
      return campaign.status;
    }

    if (campaign.endDate < referenceDate) {
      return 'Expired';
    }

    const product = this.catalog.getProductById(campaign.productId);
    const productEligible = this.sponsoredService.isProductEligibleForPromotion(
      product,
      campaign.supplierId,
    );
    const dateStarted = campaign.startDate <= referenceDate;

    if (dateStarted && productEligible && campaign.paymentSatisfied) {
      return 'Active';
    }

    return 'Approved';
  }

  createCampaign(input: CreateAdvertisementInput): AdvertisementActionResult {
    const supplier = this.auth.currentSupplier();
    if (!supplier || !this.auth.isApprovedSupplier()) {
      return { ok: false, message: 'Only approved suppliers can create advertisement campaigns.' };
    }

    const campaignName = input.campaignName.trim();
    if (!campaignName) {
      return { ok: false, message: 'Please enter a campaign name.' };
    }

    const product = this.catalog.getProductById(input.productId);
    if (!this.sponsoredService.isProductEligibleForPromotion(product, supplier.id)) {
      return {
        ok: false,
        message: 'Only your approved, active, in-stock electronics products can be advertised.',
      };
    }

    if (!input.placements || input.placements.length === 0) {
      return { ok: false, message: 'Please select at least one ad placement.' };
    }

    if (!input.startDate || !input.endDate) {
      return { ok: false, message: 'Please select both start and end dates.' };
    }

    if (input.endDate <= input.startDate) {
      return { ok: false, message: 'End date must be later than the start date.' };
    }

    if (!Number.isFinite(input.budget) || input.budget <= 0) {
      return { ok: false, message: 'Please enter a valid campaign budget greater than 0 LKR.' };
    }

    const created: AdvertisementCampaign = {
      id: `ad-${Date.now()}`,
      campaignName,
      supplierId: supplier.id,
      supplierName: supplier.businessName,
      productId: product!.id,
      placements: [...new Set(input.placements)],
      startDate: input.startDate,
      endDate: input.endDate,
      budget: Math.round(input.budget),
      paymentIntegrationPending: true,
      paymentSatisfied: false,
      status: 'Pending Approval',
      createdAt: this.todayIso(),
    };

    this.campaigns.update((list) => [created, ...list]);
    this.portal.addNotification({
      recipientRole: 'admin',
      title: 'New Supplier Advertisement Request',
      message: `${supplier.businessName} submitted "${created.campaignName}" for Admin approval.`,
      type: 'info',
    });

    return {
      ok: true,
      message: 'Advertisement campaign submitted for Admin approval.',
      campaign: created,
    };
  }

  calculateDurationDays(startDate: string, endDate: string): number {
    if (!startDate || !endDate || endDate <= startDate) return 0;
    const startMs = Date.parse(`${startDate}T00:00:00Z`);
    const endMs = Date.parse(`${endDate}T00:00:00Z`);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return 0;
    return Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
  }

  formatPlacementShort(placements: AdvertisementPlacement[]): string {
    const hasHome = placements.includes('Homepage');
    const hasProducts = placements.includes('Products Page');
    if (hasHome && hasProducts) return 'Both';
    if (hasHome) return 'Homepage';
    if (hasProducts) return 'Products Page';
    return '—';
  }

  formatPlacementFull(placements: AdvertisementPlacement[]): string {
    const hasHome = placements.includes('Homepage');
    const hasProducts = placements.includes('Products Page');
    if (hasHome && hasProducts) return 'Both Homepage and Products Page';
    if (hasHome) return 'Homepage';
    if (hasProducts) return 'Products Page';
    return '—';
  }

  calculateCtr(analytics?: AdvertisementAnalytics): number | null {
    if (!analytics) return null;
    if (
      analytics.impressions === null ||
      analytics.clicks === null ||
      analytics.impressions <= 0
    ) {
      return null;
    }
    return (analytics.clicks / analytics.impressions) * 100;
  }

  private todayIso(): string {
    return new Date().toISOString().slice(0, 10);
  }
}

