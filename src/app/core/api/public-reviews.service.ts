
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ANONYMOUS_API_REQUEST } from './api-auth.interceptor';
import { ApiUrl } from './api-url';

export interface PublicReview {
  id: number;
  rating: number;
  comment: string | null;
  createdAtUtc: string;
  reviewerDisplayName: string;
}

export interface PublicReviewsPage {
  items: PublicReview[];
  page: number;
  pageSize: number;
  totalReviewCount: number;
  totalPages: number;
  averageRating: number | null;
}

@Injectable({ providedIn: 'root' })
export class PublicReviewsService {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);

  list(productId: number, page = 1, pageSize = 20) {
    return this.http.get<PublicReviewsPage>(
      this.urls.resolve(`products/${productId}/reviews`),
      {
        params: new HttpParams()
          .set('page', page)
          .set('pageSize', pageSize),
        context: new HttpContext().set(ANONYMOUS_API_REQUEST, true)
      }
    );
  }
}
