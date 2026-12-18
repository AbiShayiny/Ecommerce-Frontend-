import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from '../../../../core/api/api-auth.interceptor';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService, SessionState } from '../../../../core/services/auth.service';
import { AdminProductsComponent } from './products';
const item = { imageId: 7, productId: 42, productName: 'Synthetic product', supplierId: 9, supplierBusinessName: 'Synthetic supplier', moderationStatus: 'Pending', displayOrder: 1, isPrimary: false, productStatus: 'Published', productModerationStatus: 'Active', supplierApprovalStatus: 'Approved', supplierAccountActive: true, categoryActive: true, previewUrl: '/api/admin/products/images/42/images/7' };
const page = { items: [item], page: 1, pageSize: 25, totalCount: 26, totalPages: 2, hasPreviousPage: false, hasNextPage: true };
function setup() {
  const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 }); let version = 1;
  TestBed.configureTestingModule({ imports: [AdminProductsComponent], providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => version, isAdminSignedIn: () => session().status === 'authenticated' && (session() as any).role === 'Admin', invalidate: vi.fn() } }] });
  TestBed.inject(ApiAccessToken).set('synthetic-token'); const fixture = TestBed.createComponent(AdminProductsComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl); fixture.detectChanges();
  return { fixture, c: fixture.componentInstance as any, http, urls, session, switchNow: () => { version++; session.set({ status: 'authenticated', role: 'Admin', userId: 'other', expiresAt: Date.now()+60000 }); }, invalidate: () => { version++; session.set({ status: 'invalidated' }); fixture.detectChanges(); } };
}
function queue(http: HttpTestingController, urls: ApiUrl) { return http.expectOne(r => r.url === urls.resolve('admin/product-images') && r.params.get('status') === 'Pending'); }
describe('Admin product moderation', () => {
  it.each(['approve-image','suspend-product'])('rejects stale %s before the reset effect', action => { const {fixture,c,http,urls,switchNow}=setup(); queue(http,urls).flush(page); c.inspect(item); c.confirm(action); if(action==='suspend-product') c.reason.set('Reason'); switchNow(); c.submit(); expect(http.match(r=>r.method==='PUT')).toHaveLength(0); fixture.destroy(); http.verify(); });
  it('preserves a confirmation through same-session refresh', () => { const {fixture,c,http,urls,session}=setup(); queue(http,urls).flush(page); c.inspect(item); c.confirm('approve-image'); session.set({status:'authenticated',role:'Admin',userId:'admin',expiresAt:Date.now()+120000}); fixture.detectChanges(); expect(c.decision()).toBe('approve-image'); c.submit(); const request=http.expectOne(urls.resolve('admin/products/images/42/images/7/moderation-status')); request.flush({}, {status:409,statusText:'Conflict'}); fixture.destroy(); http.verify(); });
  it('renders the authenticated pending queue, pagination and product context', () => {
    const { fixture, c, http, urls } = setup(); expect(fixture.nativeElement.textContent).toContain('Loading pending images'); const req = queue(http, urls); expect(req.request.params.get('page')).toBe('1'); expect(req.request.params.get('pageSize')).toBe('25'); expect(req.request.headers.get('Authorization')).toBe('Bearer synthetic-token'); req.flush(page); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Synthetic product'); fixture.nativeElement.querySelector('.link-btn').click(); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Synthetic supplier'); expect(fixture.nativeElement.textContent).toContain('Published'); expect(fixture.nativeElement.querySelector('app-admin-image-preview')).not.toBeNull(); const preview = fixture.nativeElement.querySelector('app-admin-image-preview'); preview.querySelector('button').click(); http.expectOne(urls.resolve('admin/products/images/42/images/7')).flush(new Blob([]), { status: 404, statusText: 'Not Found' }); fixture.detectChanges(); expect(preview.textContent).toContain('Image not found');
    c.go(2); const second = queue(http, urls); expect(second.request.params.get('page')).toBe('2'); second.flush({ ...page, page: 2, items: [], hasNextPage: false, hasPreviousPage: true }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No pending images'); fixture.destroy(); http.verify();
  });
  it('validates image decisions, prevents duplicates, handles conflicts and refreshes after success', () => {
    const { fixture, c, http, urls } = setup(); queue(http, urls).flush(page); c.inspect(item); c.confirm('reject-image'); c.reason.set(' '); c.submit(); expect(c.error()).toContain('reason'); http.expectNone(urls.resolve('admin/products/images/42/images/7/moderation-status'));
    c.reason.set('x'.repeat(1001)); c.submit(); http.expectNone(urls.resolve('admin/products/images/42/images/7/moderation-status'));
    c.reason.set(' reason '); c.submit(); c.submit(); const rejected = http.expectOne(urls.resolve('admin/products/images/42/images/7/moderation-status')); expect(rejected.request.method).toBe('PUT'); expect(rejected.request.body).toEqual({ moderationStatus: 'Rejected', rejectionReason: 'reason' }); rejected.flush({}, { status: 409, statusText: 'Conflict' }); expect(c.error()).toContain('conflicts'); http.expectNone(urls.resolve('admin/products/images/42/images/7/moderation-status'));
    c.confirm('approve-image'); c.submit(); const approve = http.expectOne(urls.resolve('admin/products/images/42/images/7/moderation-status')); expect(approve.request.body).toEqual({ moderationStatus: 'Approved' }); approve.flush({ productId: 42, imageId: 7, moderationStatus: 'Approved' }); queue(http, urls).flush({ ...page, items: [] }); expect(c.selected()).toBeNull(); expect(c.feedback()).toContain('saved'); fixture.destroy(); http.verify();
  });
  it('suspends and reinstates only the returned product state with exact payloads', () => {
    const { fixture, c, http, urls } = setup(); queue(http, urls).flush(page); c.inspect(item); c.confirm('reinstate-product'); expect(c.decision()).toBeNull(); c.confirm('suspend-product'); c.submit(); expect(c.error()).toContain('reason'); c.reason.set(' Risk '); c.submit();
    const suspend = http.expectOne(urls.resolve('admin/products/42/moderation-status')); expect(suspend.request.method).toBe('PUT'); expect(suspend.request.body).toEqual({ moderationStatus: 'Suspended', reason: 'Risk' }); suspend.flush({ productId: 42, moderationStatus: 'Suspended' }); const suspended = { ...item, productModerationStatus: 'Suspended' }; queue(http, urls).flush({ ...page, items: [suspended] });
    c.inspect(suspended); c.confirm('reinstate-product'); c.submit(); const reinstate = http.expectOne(urls.resolve('admin/products/42/moderation-status')); expect(reinstate.request.body).toEqual({ moderationStatus: 'Active', reason: null }); reinstate.flush({ productId: 42, moderationStatus: 'Active' }); queue(http, urls).flush(page); fixture.destroy(); http.verify();
  });
  it('fences out-of-order reads and old mutation responses and handles authorization errors', () => {
    const { fixture, c, http, urls, invalidate } = setup(); const old = queue(http, urls); c.load(); queue(http, urls).flush({}, { status: 403, statusText: 'Forbidden' }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('not authorized'); old.flush(page); expect(c.result()).toBeNull();
    c.load(); queue(http, urls).flush(page); c.inspect(item); c.confirm('approve-image'); c.submit(); const pending = http.expectOne(urls.resolve('admin/products/images/42/images/7/moderation-status')); invalidate(); pending.flush({ productId: 42, imageId: 7, moderationStatus: 'Approved' }); expect(c.feedback()).toBe(''); expect(c.selected()).toBeNull(); http.expectNone(r => r.url === urls.resolve('admin/product-images')); fixture.destroy(); http.verify();
  });
  it('refreshes the queue after successful rejection and fences a delayed decision', () => {
    const { fixture, c, http, urls, invalidate } = setup(); queue(http, urls).flush(page); c.inspect(item); c.confirm('reject-image'); c.reason.set('Unclear image'); c.submit();
    http.expectOne(urls.resolve('admin/products/images/42/images/7/moderation-status')).flush({ productId: 42, imageId: 7, moderationStatus: 'Rejected', rejectionReason: 'Unclear image' }); queue(http, urls).flush(page); expect(c.feedback()).toContain('saved');
    c.inspect(item); c.confirm('approve-image'); c.submit(); const stale = http.expectOne(urls.resolve('admin/products/images/42/images/7/moderation-status')); invalidate(); stale.flush({ productId: 42, imageId: 7, moderationStatus: 'Approved' }); http.expectNone(r => r.url === urls.resolve('admin/product-images')); expect(c.selected()).toBeNull(); fixture.destroy(); http.verify();
  });
  it.each(['Approved','Rejected','All'] as const)('labels empty %s results accurately and sends the selected filter', status => {
    const {fixture,c,http,urls}=setup();queue(http,urls).flush(page);c.status.set(status);c.search.set('phone');c.applyFilters();
    const req=http.expectOne(r=>r.url===urls.resolve('admin/product-images'));expect(req.request.params.get('search')).toBe('phone');expect(req.request.params.get('status')).toBe(status==='All'?null:status);req.flush({...page,items:[],totalCount:0});fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(status==='All'?'No images on this page.':`No ${status.toLowerCase()} images on this page.`);expect(fixture.nativeElement.textContent).not.toContain('pending images on this page');http.verify();fixture.destroy();
  });
  it('distinguishes unavailable history from empty history and retries without a write',()=>{
    const {fixture,c,http,urls}=setup();queue(http,urls).flush(page);c.inspect(item);c.loadSelectedHistory();http.expectOne(urls.resolve('admin/product-images/7/history')).flush({}, {status:503,statusText:'Unavailable'});fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Moderation history is unavailable');expect(fixture.nativeElement.textContent).not.toContain('No moderation history.');
    c.loadSelectedHistory();http.expectOne(urls.resolve('admin/product-images/7/history')).flush([]);fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('No moderation history.');http.expectNone(r=>r.method==='PUT');http.verify();fixture.destroy();
  });
  it('discards history from an old selection even when requests finish out of order',()=>{
    const {fixture,c,http,urls}=setup(),other={...item,imageId:8};queue(http,urls).flush({...page,items:[item,other]});c.inspect(item);c.loadSelectedHistory();const old=http.expectOne(urls.resolve('admin/product-images/7/history'));c.inspect(other);c.loadSelectedHistory();const current=http.expectOne(urls.resolve('admin/product-images/8/history'));
    old.flush([{id:'old',imageId:7}]);expect(c.historyLoading()).toBe(true);expect(c.history()).toBeNull();current.flush([]);expect(c.history()).toEqual([]);expect(c.historyLoading()).toBe(false);http.verify();fixture.destroy();
  });
  it('renders returned moderation history for the selected image',()=>{
    const {fixture,c,http,urls}=setup();queue(http,urls).flush(page);c.inspect(item);c.loadSelectedHistory();
    http.expectOne(urls.resolve('admin/product-images/7/history')).flush([{id:'event-1',imageId:7,adminUserId:'admin',previousStatus:'Pending',newStatus:'Rejected',reason:'Blurry',occurredAtUtc:'2026-01-01T00:00:00Z'}]);
    fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Blurry');expect(fixture.nativeElement.textContent).toContain('Rejected');http.verify();fixture.destroy();
  });
});
