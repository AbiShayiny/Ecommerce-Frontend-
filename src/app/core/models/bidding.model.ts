export type BiddingWindowStatus = 'Upcoming' | 'Live' | 'Completed';

export type SupplierBidRankStatus = 'Lowest' | 'Not Lowest';

export type BidSelectionStatus = 'Pending' | 'Selected' | 'Not Selected';

export type ProductCondition = 'New' | 'Used';

/**
 * Supplier-safe view of an Admin-approved Competitive Reverse Bidding request.
 * Never includes buyer PII (name, email, phone) or other suppliers' details.
 */
export interface BiddingRequest {
  id: string;
  productId?: string;
  productName: string;
  category: string;
  specifications: Record<string, string>;
  quantity: number;
  maxBudget: number;
  condition?: ProductCondition;
  preferredBrand?: string;
  additionalRequirements?: string;
  startDateTime: string; // ISO 8601 UTC/local timestamp
  endDateTime: string;   // ISO 8601 UTC/local timestamp
  durationMinutes?: number;
  collectionDistrict: string;
  collectionBranchId?: string;
  collectionBranchName?: string;
  adminApproved: boolean;
  currentLowestBid: number | null;
  totalBidderCount: number;
  selectedSupplierId?: string;
  createdByBuyerId?: string;
}

export interface CreateBuyerBiddingRequestInput {
  productId: string;
  quantity: number;
  maxBudget: number;
  condition: ProductCondition;
  preferredBrand?: string;
  additionalRequirements?: string;
  collectionDistrict: string;
  collectionBranchId: string;
  startDateTime: string;
  durationMinutes: number;
}

/**
 * Logged-in supplier's own bid record for a competitive bidding request.
 */
export interface SupplierBidRecord {
  id: string;
  requestId: string;
  supplierId: string;
  myCurrentBid: number;
  submittedAt: string;
  selectionStatus: BidSelectionStatus;
}

export interface SupplierBidView {
  bid: SupplierBidRecord;
  request: BiddingRequest;
  biddingStatus: BiddingWindowStatus;
  bidStatus: SupplierBidRankStatus;
  remainingTimeLabel: string;
  canRevise: boolean;
}

