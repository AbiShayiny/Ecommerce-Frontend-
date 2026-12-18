import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AdminReview } from '../../../../core/api/admin-reviews-api';
import { AdminReviewsComponent } from './reviews';

const review: AdminReview = {
  id: 12, productId: 42, productName: 'Test phone', buyerUserId: 'buyer-1', orderId: 'order-1', rating: 4,
  comment: 'Works well', createdAtUtc: '2026-12-01T00:00:00Z', updatedAtUtc: '2026-12-01T00:00:00Z',
  reviewerDisplayName: 'Test buyer', moderationStatus: 'Pending', moderationReason: null, moderatedAtUtc: null, etag: 'review-etag',
};
const page = { items: [review], page: 1, pageSize: 100, totalCount: 201, totalPages: 3 };

describe('AdminReviewsComponent', () => {
  let fixture: ComponentFixture<AdminReviewsComponent>;
  let component: AdminReviewsComponent & any;
  let backend: HttpTestingController;
  let urls: ApiUrl;

  function start() {
    fixture = TestBed.createComponent(AdminReviewsComponent);
    component = fixture.componentInstance as any;
    fixture.detectChanges();
    backend = TestBed.inject(HttpTestingController);
    urls = TestBed.inject(ApiUrl);
    return backend.expectOne(r => r.url === urls.resolve('admin/reviews'));
  }

  beforeEach(() => TestBed.configureTestingModule({ imports: [AdminReviewsComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => { backend.verify(); fixture?.destroy(); });

  it('shows loading, renders reviews and requests the selected page for next and previous navigation', () => {
    const initial = start();
    expect(initial.request.method).toBe('GET');
    expect(initial.request.params.get('page')).toBe('1');
    expect(initial.request.params.get('pageSize')).toBe('100');
    expect(fixture.nativeElement.textContent).toContain('Loading reviews');
    initial.flush(page);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Test phone');
    expect(fixture.nativeElement.textContent).toContain('Test buyer');

    component.nextPage();
    const second = backend.expectOne(r => r.url === urls.resolve('admin/reviews') && r.params.get('page') === '2');
    expect(second.request.params.get('pageSize')).toBe('100');
    second.flush({ ...page, page: 2 });
    component.previousPage();
    const firstAgain = backend.expectOne(r => r.url === urls.resolve('admin/reviews') && r.params.get('page') === '1');
    firstAgain.flush(page);
  });

  it('sends current filters and renders empty and unavailable states', () => {
    const initial = start();
    initial.flush({ ...page, items: [], totalCount: 0, totalPages: 1 });
    component.statusFilter.set('Approved');
    component.search.set('  tablet  ');
    component.load(1);
    const filtered = backend.expectOne(r => r.url === urls.resolve('admin/reviews'));
    expect(filtered.request.params.get('status')).toBe('Approved');
    expect(filtered.request.params.get('search')).toBe('tablet');
    filtered.flush({ ...page, items: [], totalCount: 0, totalPages: 1 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No reviews match');

    component.load();
    backend.expectOne(r => r.url === urls.resolve('admin/reviews')).flush({}, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Reviews are unavailable');
  });

  it('submits a moderated review once with a trimmed reason and ETag, then reloads', () => {
    const initial = start(); initial.flush(page);
    component.reason.set('  Needs moderation  ');
    component.moderate(review, 'Rejected');
    component.moderate(review, 'Rejected');
    const update = backend.expectOne(urls.resolve('admin/reviews/12/moderation-status'));
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({ moderationStatus: 'Rejected', reason: 'Needs moderation', etag: 'review-etag' });
    expect(update.request.headers.get('If-Match')).toBe('review-etag');
    backend.expectNone(urls.resolve('admin/reviews/12/moderation-status'));
    update.flush({ ...review, moderationStatus: 'Rejected' });
    const reload = backend.expectOne(r => r.url === urls.resolve('admin/reviews') && r.params.get('page') === '1');
    reload.flush({ ...page, items: [{ ...review, moderationStatus: 'Rejected' }] });
    expect(component.reason()).toBe('');
    expect(component.saving()).toBeNull();
  });

  it('reports a moderation conflict and loads moderation history', () => {
    const initial = start(); initial.flush(page);
    component.moderate(review, 'Hidden');
    backend.expectOne(urls.resolve('admin/reviews/12/moderation-status')).flush({}, { status: 409, statusText: 'Conflict' });
    expect(component.error()).toContain('review changed');

    component.showHistory(review);
    expect(component.historyReviewId()).toBe(12);
    backend.expectOne(urls.resolve('admin/reviews/12/history')).flush([{ id: 1, reviewId: 12, adminUserId: 'admin', previousStatus: 'Pending', newStatus: 'Hidden', reason: 'Policy', createdAtUtc: '2026-12-02T00:00:00Z' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Policy');
  });
});
