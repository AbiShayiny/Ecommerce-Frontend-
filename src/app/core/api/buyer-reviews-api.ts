
import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, of, switchMap } from 'rxjs';
import { ApiUrl } from './api-url';
import { PublicReview } from './public-reviews.service';

export interface ReviewWrite {
  rating: number;
  comment: string | null;
}

export interface ReviewResponse extends PublicReview {
  productId: number;
  orderId: string;
  updatedAtUtc: string;
  moderationStatus: number | string;
  moderationReason: string | null;
  moderatedAtUtc: string | null;
  etag: string;
}

export interface BuyerReview extends ReviewResponse {
  productName: string;
}

export interface BuyerReviewsPage {
  items: BuyerReview[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface VersionedReview {
  review: ReviewResponse;
  etag: string;
}

/** SQL rowversion is eight bytes, encoded as a quoted canonical Base64 ETag. */
export function validReviewEtag(value: string): boolean {
  if (!/^"[A-Za-z0-9+/]{11}="$/.test(value)) return false;
  try { const decoded = atob(value.slice(1, -1)); return decoded.length === 8 && btoa(decoded) === value.slice(1, -1); }
  catch { return false; }
}

@Injectable({ providedIn: 'root' })
export class BuyerReviewsApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);

  private versioned(review: ReviewResponse, headerEtag?: string | null): VersionedReview {
    const bodyEtag = review?.etag ?? '';
    if (!validReviewEtag(bodyEtag) || (headerEtag != null && (!validReviewEtag(headerEtag) || headerEtag !== bodyEtag))) {
      throw new Error('The review ETag could not be verified.');
    }
    const etag = bodyEtag;

    return { review, etag };
  }

  create(
    orderId: string,
    productId: number,
    body: ReviewWrite
  ): Observable<VersionedReview> {
    return this.http.post<ReviewResponse>(
      this.urls.resolve(`orders/${orderId}/review`),
      { productId, ...body }
    ).pipe(
      map(review => this.versioned(review))
    );
  }

  mine(page = 1, pageSize = 100): Observable<BuyerReviewsPage> {
    return this.http.get<BuyerReviewsPage>(
      this.urls.resolve('reviews/mine'),
      { params: { page, pageSize } }
    );
  }

  getOwned(orderId: string, productId: number): Observable<VersionedReview | null> {
    let totalCount: number | undefined;
    let totalPages: number | undefined;
    const seen = new Set<number>();
    const findOnPage = (page: number): Observable<VersionedReview | null> =>
      this.mine(page, 100).pipe(
      switchMap(result => {
        if (!Array.isArray(result.items) || result.page !== page || result.pageSize !== 100 ||
            !Number.isSafeInteger(result.totalCount) || result.totalCount < 0 ||
            !Number.isInteger(result.totalPages) || result.totalPages !== Math.ceil(result.totalCount / 100) ||
            (totalCount !== undefined && (result.totalCount !== totalCount || result.totalPages !== totalPages))) {
          throw new Error('The review page could not be verified.');
        }
        totalCount = result.totalCount; totalPages = result.totalPages;
        for (const item of result.items) {
          if (!Number.isInteger(item.id) || item.id <= 0 || item.id > 2147483647 ||
              typeof item.orderId !== 'string' || !Number.isInteger(item.productId) || seen.has(item.id)) {
            throw new Error('The review page could not be verified.');
          }
          seen.add(item.id);
        }
        const review = result.items.find(
          item =>
            item.orderId.toLowerCase() === orderId.toLowerCase() &&
            item.productId === productId
        );

        if (review) return of(this.versioned(review));
        return page < result.totalPages ? findOnPage(page + 1) : of(null);
      })
    );
    return findOnPage(1);
  }

  update(
    reviewId: number,
    body: ReviewWrite,
    etag: string
  ): Observable<VersionedReview> {
    return this.http.put<ReviewResponse>(
      this.urls.resolve(`reviews/${reviewId}`),
      body,
      {
        observe: 'response',
        headers: { 'If-Match': etag }
      }
    ).pipe(
      map((response: HttpResponse<ReviewResponse>) => {
        if (!response.body) {
          throw new Error('The review update response was empty.');
        }

        const result = this.versioned(response.body, response.headers.get('ETag'));

        return result;
      })
    );
  }

  delete(reviewId: number, etag: string): Observable<void> {
    return this.http.delete<void>(
      this.urls.resolve(`reviews/${reviewId}`),
      { headers: { 'If-Match': etag } }
    );
  }
}
