import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { apiAuthInterceptor, ApiAccessToken } from './api-auth.interceptor';
import { ApiUrl } from './api-url';
import { PublicReviewsService } from './public-reviews.service';

describe('public reviews API', () => {
  it('requests the exact anonymous route and preserves the response contract', () => {
    TestBed.configureTestingModule({providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting()]});
    TestBed.inject(ApiAccessToken).set('synthetic-token');
    const api = TestBed.inject(PublicReviewsService), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    const response = {items:[{id:'12',rating:4,comment:'Good',createdAtUtc:'2026-01-01T00:00:00Z',reviewerDisplayName:'Anonymous'}],page:2,pageSize:20,totalReviewCount:21,totalPages:2,averageRating:4.5};
    let actual: unknown; api.list(42,2).subscribe(value => actual = value);
    const req = http.expectOne(r => r.url === urls.resolve('products/42/reviews'));
    expect(req.request.method).toBe('GET'); expect(req.request.params.get('page')).toBe('2'); expect(req.request.params.get('pageSize')).toBe('20'); expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(response); expect(actual).toEqual(response); http.verify();
  });
});
