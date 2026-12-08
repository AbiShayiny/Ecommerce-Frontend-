import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
import { PublicReview } from './public-reviews.service';
export interface ReviewWrite { rating: number; comment: string | null; }
@Injectable({providedIn: 'root'})
export class BuyerReviewsApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  create(orderId: string, productId: number, body: ReviewWrite) { return this.http.post<PublicReview>(this.urls.resolve(`orders/${orderId}/review`), {productId, ...body}); }
  update(reviewId: number, body: ReviewWrite) { return this.http.put<PublicReview>(this.urls.resolve(`reviews/${reviewId}`), body); }
  delete(reviewId: number) { return this.http.delete<void>(this.urls.resolve(`reviews/${reviewId}`)); }
}
