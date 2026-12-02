import { Product } from './product.model';

export type PromotionStatus =
  | 'Pending Payment'
  | 'Payment Verification'
  | 'Pending Approval'
  | 'Active'
  | 'Rejected'
  | 'Expired';

export type PromotionPaymentStatus = 'Unpaid' | 'Submitted' | 'Verified' | 'Failed';

export interface PromotionPlan {
  id: string;
  name: string;
  durationDays: number;
  price: number;
  description: string;
  badgeText?: string;
}

export interface SponsoredPromotion {
  id: string;
  productId: string;
  supplierId: string;
  supplierName: string;
  planId: string;
  planName: string;
  durationDays: number;
  price: number;
  paymentStatus: PromotionPaymentStatus;
  paymentMethod?: string;
  paymentReference?: string;
  paymentReceiptName?: string;
  paymentVerifiedAt?: string;
  status: PromotionStatus;
  requestedAt: string;
  startDate?: string;
  endDate?: string;
  reviewedByAdminId?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface SponsoredCarouselItem {
  promotion: SponsoredPromotion;
  product: Product;
}

export interface PromotionPaymentSubmission {
  paymentMethod: string;
  paymentReference: string;
  paymentReceiptName?: string;
}

export interface PaymentVerificationResponse {
  verified: boolean;
  transactionId?: string;
  verifiedAt?: string;
  message: string;
}

