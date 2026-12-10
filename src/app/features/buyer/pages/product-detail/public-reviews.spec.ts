import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PublicReviewsPage, PublicReviewsService } from '../../../../core/api/public-reviews.service';
import { PublicReviewsComponent } from './public-reviews';

const page = (overrides: Partial<PublicReviewsPage> = {}): PublicReviewsPage => ({ items: [{ id: '1', rating: 4, comment: '<img src=x onerror=alert(1)>', createdAtUtc: '2026-01-01T00:00:00Z', reviewerDisplayName: 'Anonymous' }], page: 1, pageSize: 20, totalReviewCount: 21, totalPages: 2, averageRating: 4.25, ...overrides });
function setup() {
  const requests: Subject<PublicReviewsPage>[] = [];
  const api = { list: vi.fn(() => { const s = new Subject<PublicReviewsPage>(); requests.push(s); return s; }) };
  TestBed.configureTestingModule({ imports: [PublicReviewsComponent], providers: [{ provide: PublicReviewsService, useValue: api }] });
  const fixture = TestBed.createComponent(PublicReviewsComponent); fixture.componentRef.setInput('productId', 7); fixture.detectChanges();
  return { fixture, api, requests };
}
describe('public reviews panel', () => {
  it('renders server aggregates and review text safely and pages through results', () => {
    const {fixture, api, requests} = setup(); expect(api.list).toHaveBeenCalledWith(7,1); expect(fixture.nativeElement.textContent).toContain('Loading reviews');
    requests[0].next(page()); fixture.detectChanges(); const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('4.25 / 5 (21 reviews)'); expect(el.textContent).toContain('Rating: 4 / 5'); expect(el.textContent).toContain('<img src=x onerror=alert(1)>'); expect(el.querySelector('img')).toBeNull(); expect(el.textContent).toContain('Anonymous');
    (Array.from(el.querySelectorAll('button')).find(b => b.textContent?.includes('Next')) as HTMLButtonElement).click(); expect(api.list).toHaveBeenLastCalledWith(7,2); requests[1].next(page({page:2,items:[]})); fixture.detectChanges(); expect(el.textContent).toContain('No reviews on this page');
  });
  it('discards stale responses on product change and handles empty and retry states', () => {
    const {fixture, api, requests} = setup(); fixture.componentRef.setInput('productId', 8); fixture.detectChanges(); expect(api.list).toHaveBeenLastCalledWith(8,1);
    requests[0].next(page()); requests[1].error({status:503}); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Reviews are unavailable'); expect(fixture.nativeElement.textContent).not.toContain('4.25');
    fixture.nativeElement.querySelector('button').click(); requests[2].next(page({items:[],totalReviewCount:0,totalPages:0,averageRating:null})); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No reviews yet'); expect(fixture.nativeElement.textContent).not.toContain('Average rating');
  });
  it('reports a product that became unavailable', () => { const {fixture, requests} = setup(); requests[0].error({status:404}); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('no longer available'); });
});
