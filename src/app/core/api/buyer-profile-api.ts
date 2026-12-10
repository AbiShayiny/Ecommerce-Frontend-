import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export interface BuyerProfile { fullName: string | null; email: string | null; phone: string | null; address: string | null; district: string | null; }
export interface UpdateBuyerProfile { fullName: string; phone: string; address: string; district: string; }
@Injectable({providedIn:'root'})
export class BuyerProfileApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  get() { return this.http.get<BuyerProfile>(this.urls.resolve('buyer/profile')); }
  getVersioned() { return this.http.get<BuyerProfile>(this.urls.resolve('buyer/profile'),{observe:'response'}); }
  update(value:UpdateBuyerProfile, etag:string) { return this.http.put<BuyerProfile>(this.urls.resolve('buyer/profile'),value,{headers:{'If-Match':etag}}); }
}
