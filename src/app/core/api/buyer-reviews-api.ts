import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { ApiUrl } from './api-url';
import { PublicReview } from './public-reviews.service';
export interface ReviewWrite { rating: number; comment: string | null; }
export interface VersionedReview { review:PublicReview; etag:string; }
export interface ReviewReceipt { status:'committed'; action:'create'|'update'|'delete'; orderId:string; productId:number; reviewId:string; version:string|null; }
export interface ReviewOperationDiscovery {
  items: Array<{
    operationId:string;
    action:'create'|'update'|'delete';
    orderId:string;
    productId:number;
    reviewId:string;
    version:string|null;
    completedAtUtc:string;
  }>;
}
@Injectable({providedIn: 'root'})
export class BuyerReviewsApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  private versioned(response:HttpResponse<PublicReview>):VersionedReview { return {review:response.body as PublicReview,etag:response.headers.get('ETag')??''}; }
  create(orderId: string, productId: number, body: ReviewWrite, operation?:string) { return this.http.post<PublicReview>(this.urls.resolve(`orders/${orderId}/review`), {productId, ...body},{observe:'response',headers:operation?{'Review-Operation-Id':operation}:{}}).pipe(map(response=>this.versioned(response))); }
  getOwned(orderId: string, productId: number) { return this.http.get<PublicReview>(this.urls.resolve(`orders/${orderId}/reviews/${productId}`),{observe:'response'}).pipe(map(response=>this.versioned(response))); }
  update(reviewId: string, body: ReviewWrite, etag:string, operation?:string) { return this.http.put<PublicReview>(this.urls.resolve(`reviews/${encodeURIComponent(reviewId)}`), body,{observe:'response',headers:operation?{'If-Match':etag,'Review-Operation-Id':operation}:{'If-Match':etag}}).pipe(map(response=>this.versioned(response))); }
  delete(reviewId: string, etag:string, operation?:string) { return this.http.delete<void>(this.urls.resolve(`reviews/${encodeURIComponent(reviewId)}`),{headers:operation?{'If-Match':etag,'Review-Operation-Id':operation}:{'If-Match':etag}}); }
  receipt(operation:string) { return this.http.get<ReviewReceipt>(this.urls.resolve(`review-operations/${encodeURIComponent(operation)}`)); }
  discover(orderId:string,productId:number) { const params={orderId,productId}; return this.http.get<ReviewOperationDiscovery>(this.urls.resolve('review-operations'),{params}); }
}
