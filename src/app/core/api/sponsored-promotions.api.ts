import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ANONYMOUS_API_REQUEST } from './api-auth.interceptor';
import { ApiUrl } from './api-url';

export interface PublicSponsoredProduct { promotionId:string; productId:number; name:string; brand:string|null; category:string; price:number; isInStock:boolean; warrantyDurationMonths:number; supplierName:string; imageUrl:string|null; startAtUtc:string; endAtUtc:string; }
export interface PromotionPlan { id:string; name:string; durationDays:number; price:number; description:string; badgeText:string|null; }
export interface SponsoredPromotionRecord { id:string; productId:number; supplierId:number; supplierName:string; planId:string; planName:string; durationDays:number; price:number; paymentStatus:string|number; status:string|number; paymentMethod:string|null; paymentReference:string|null; paymentReceiptName:string|null; requestedAtUtc:string; paymentVerifiedAtUtc:string|null; startAtUtc:string|null; endAtUtc:string|null; rejectionReason:string|null; }

@Injectable({providedIn:'root'})
export class SponsoredPromotionsApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  private readonly anonymous = new HttpContext().set(ANONYMOUS_API_REQUEST, true);
  public() { return this.http.get<PublicSponsoredProduct[]>(this.urls.resolve('promotions/public'), { context: this.anonymous }).pipe(map(items => items.map(item => ({ ...item, imageUrl: item.imageUrl ? this.urls.resolve(item.imageUrl) : null })))); }
  plans() { return this.http.get<PromotionPlan[]>(this.urls.resolve('promotions/plans'), { context: this.anonymous }); }
  supplier() { return this.http.get<SponsoredPromotionRecord[]>(this.urls.resolve('promotions/supplier')); }
  createSupplier(productId:number, productPlanId:string) { return this.http.post<SponsoredPromotionRecord>(this.urls.resolve(`promotions/supplier/products/${productId}`), { productPlanId }); }
  submitPayment(promotionId:string, body:{paymentMethod:string;paymentReference:string;paymentReceiptName?:string|null}) { return this.http.post<SponsoredPromotionRecord>(this.urls.resolve(`promotions/supplier/${promotionId}/payment`), body); }
  admin() { return this.http.get<SponsoredPromotionRecord[]>(this.urls.resolve('promotions/admin')); }
  verifyPayment(promotionId:string) { return this.http.post<SponsoredPromotionRecord>(this.urls.resolve(`promotions/admin/${promotionId}/verify-payment`), {}); }
  approve(promotionId:string) { return this.http.post<SponsoredPromotionRecord>(this.urls.resolve(`promotions/admin/${promotionId}/approve`), {}); }
  reject(promotionId:string, reason:string) { return this.http.post<SponsoredPromotionRecord>(this.urls.resolve(`promotions/admin/${promotionId}/reject`), { reason }); }
}
