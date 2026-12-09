export type AdvertisementStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Active'
  | 'Rejected'
  | 'Expired'
  | 'Paused';

export type AdvertisementPlacement = 'Homepage' | 'Products Page';

export interface AdvertisementAnalytics {
  impressions: number | null;
  clicks: number | null;
}

export interface AdvertisementCampaign {
  id: string;
  campaignName: string;
  supplierId: string;
  supplierName: string;
  productId: string;
  placements: AdvertisementPlacement[];
  startDate: string;
  endDate: string;
  budget: number;
  paymentIntegrationPending: boolean;
  paymentSatisfied: boolean;
  status: AdvertisementStatus;
  adminRemarks?: string;
  analytics?: AdvertisementAnalytics;
  createdAt: string;
}

export interface CreateAdvertisementInput {
  campaignName: string;
  productId: string;
  placements: AdvertisementPlacement[];
  startDate: string;
  endDate: string;
  budget: number;
}

