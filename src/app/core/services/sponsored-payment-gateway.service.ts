import { Injectable } from '@angular/core';
import {
  PaymentVerificationResponse,
  SponsoredPromotion,
} from '../models';

/**
 * Payment gateway abstraction for Sponsored Product promotions.
 * Currently backed by mock validation until backend payment verification APIs are wired.
 */
@Injectable({ providedIn: 'root' })
export class SponsoredPaymentGatewayService {
  /**
   * Verifies a submitted promotion payment reference.
   * Never marks a payment verified unless a valid non-empty reference is present.
   */
  verifyPromotionPayment(promotion: SponsoredPromotion): PaymentVerificationResponse {
    const reference = promotion.paymentReference?.trim() ?? '';
    if (reference.length < 4) {
      return {
        verified: false,
        message: 'Payment verification failed: missing or invalid transaction reference.',
      };
    }

    if (promotion.paymentStatus !== 'Submitted' && promotion.paymentStatus !== 'Verified') {
      return {
        verified: false,
        message: 'Payment proof has not been submitted yet.',
      };
    }

    return {
      verified: true,
      transactionId: reference,
      verifiedAt: new Date().toISOString().slice(0, 10),
      message: `Payment reference ${reference} verified.`,
    };
  }
}

