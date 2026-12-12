import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface SavedProduct {
  productId: number; name: string; brand: string | null; price: number; isInStock: boolean;
  warrantyDurationMonths: number; savedAtUtc: string; imageUrl: string | null;
  averageRating: number | null; reviewCount: number;
}

@Injectable({ providedIn: 'root' })
export class SavedProductsApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  list() { return this.http.get<SavedProduct[]>(this.urls.resolve('buyer/saved-products')); }
  save(productId: number) { return this.http.put<SavedProduct>(this.urls.resolve(`buyer/saved-products/${productId}`), {}); }
  remove(productId: number) { return this.http.delete<void>(this.urls.resolve(`buyer/saved-products/${productId}`)); }
}
