import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminReviewsApi } from './admin-reviews-api';
import { ApiUrl } from './api-url';

describe('AdminReviewsApi transport', () => {
  let api: AdminReviewsApi;
  let backend: HttpTestingController;
  let urls: ApiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AdminReviewsApi);
    backend = TestBed.inject(HttpTestingController);
    urls = TestBed.inject(ApiUrl);
  });

  afterEach(() => backend.verify());

  it('sends review list filters and pagination as query parameters', () => {
    api.list({ page: 3, pageSize: 100, status: 'Pending', search: 'phone', productId: 42 }).subscribe();
    const request = backend.expectOne(url => url.url === urls.resolve('admin/reviews'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys().sort()).toEqual(['page', 'pageSize', 'productId', 'search', 'status']);
    expect(request.request.params.get('page')).toBe('3');
    expect(request.request.params.get('pageSize')).toBe('100');
    expect(request.request.params.get('status')).toBe('Pending');
    expect(request.request.params.get('search')).toBe('phone');
    expect(request.request.params.get('productId')).toBe('42');
    request.flush({ items: [], page: 3, pageSize: 100, totalCount: 0, totalPages: 0 });
  });

  it('loads a review and its moderation history from their detail endpoints', () => {
    api.get(12).subscribe();
    const detail = backend.expectOne(urls.resolve('admin/reviews/12'));
    expect(detail.request.method).toBe('GET');
    detail.flush({ id: 12 });

    api.history(12).subscribe();
    const history = backend.expectOne(urls.resolve('admin/reviews/12/history'));
    expect(history.request.method).toBe('GET');
    history.flush([]);
  });

  it('sends moderation status, reason and the supplied ETag', () => {
    api.moderate(12, 'Rejected', 'Not relevant', 'review-etag').subscribe();
    const request = backend.expectOne(urls.resolve('admin/reviews/12/moderation-status'));
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ moderationStatus: 'Rejected', reason: 'Not relevant', etag: 'review-etag' });
    expect(request.request.headers.get('If-Match')).toBe('review-etag');
    request.flush({ id: 12 });
  });

  it('omits If-Match when no ETag was supplied', () => {
    api.moderate(12, 'Approved', null).subscribe();
    const request = backend.expectOne(urls.resolve('admin/reviews/12/moderation-status'));
    expect(request.request.body).toEqual({ moderationStatus: 'Approved', reason: null, etag: undefined });
    expect(request.request.headers.has('If-Match')).toBe(false);
    request.flush({ id: 12 });
  });
});
