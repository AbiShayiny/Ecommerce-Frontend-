import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export type CheckoutPaymentMethod = 1 | 2;
export interface CheckoutOrder { orderId:string; supplierId:number; total:number; currency:string; paymentMethod:number|string; paymentStatus:number|string; }
export interface CheckoutResponse { total:number; currency:string; paymentMethod:number|string; orders:CheckoutOrder[]; }
export interface CheckoutOutcome { status:'committed'|'unresolved'; checkout:CheckoutResponse|null; }
@Injectable({providedIn:'root'})
export class CheckoutApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  place(key:string,paymentMethod:CheckoutPaymentMethod) { return this.http.post<CheckoutResponse>(this.urls.resolve('checkout'),{paymentMethod},{headers:new HttpHeaders({'Idempotency-Key':key})}); }
  outcome(key:string) { return this.http.get<CheckoutOutcome>(this.urls.resolve('checkout/outcome'),{headers:new HttpHeaders({'Idempotency-Key':key})}); }
}
