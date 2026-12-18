import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';

export interface PublicSponsoredProduct { promotionId:string; productId:number; name:string; brand:string|null; category:string; price:number; isInStock:boolean; warrantyDurationMonths:number; supplierName:string; imageUrl:string|null; startAtUtc:string; endAtUtc:string; }
export interface PromotionPlan { id:string; name:string; durationDays:number; price:number; description:string; badgeText:string|null; }
export interface SponsoredPromotionRecord { id:string; productId:number; supplierId:number; supplierName:string; planId:string; planName:string; durationDays:number; price:number; paymentStatus:string|number; status:string|number; paymentMethod:string|null; paymentReference:string|null; paymentReceiptName:string|null; requestedAtUtc:string; paymentVerifiedAtUtc:string|null; startAtUtc:string|null; endAtUtc:string|null; rejectionReason:string|null; }

@Injectable({providedIn:'root'})
export class SponsoredPromotionsApi {
  public(): Observable<PublicSponsoredProduct[]> { return this.unavailable<PublicSponsoredProduct[]>(); }
  plans(): Observable<PromotionPlan[]> { return this.unavailable<PromotionPlan[]>(); }
  supplier(): Observable<SponsoredPromotionRecord[]> { return this.unavailable<SponsoredPromotionRecord[]>(); }
  createSupplier(_productId: number, _productPlanId: string): Observable<SponsoredPromotionRecord> { return this.unavailable<SponsoredPromotionRecord>(); }
  submitPayment(_promotionId: string, _body: {paymentMethod: string; paymentReference: string; paymentReceiptName?: string | null}): Observable<SponsoredPromotionRecord> { return this.unavailable<SponsoredPromotionRecord>(); }
  admin(): Observable<SponsoredPromotionRecord[]> { return this.unavailable<SponsoredPromotionRecord[]>(); }
  verifyPayment(_promotionId: string): Observable<SponsoredPromotionRecord> { return this.unavailable<SponsoredPromotionRecord>(); }
  approve(_promotionId: string): Observable<SponsoredPromotionRecord> { return this.unavailable<SponsoredPromotionRecord>(); }
  reject(_promotionId: string, _reason: string): Observable<SponsoredPromotionRecord> { return this.unavailable<SponsoredPromotionRecord>(); }

  private unavailable<T>(): Observable<T> {
    return throwError(() => new Error('Sponsored promotions are unavailable: the configured backend does not expose these operations.'));
  }
}
