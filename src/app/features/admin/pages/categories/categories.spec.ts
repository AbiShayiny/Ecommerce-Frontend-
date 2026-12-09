import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from '../../../../core/api/api-auth.interceptor';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService, SessionState } from '../../../../core/services/auth.service';
import { AdminCategoriesComponent } from './categories';

const root = { id: 1, code: 'electronics', name: 'Electronics', description: null, parentId: null, parentCategoryId: null, isActive: true, rowVersion: 'AAAAAAAAAAE=' };
const parent = { id: 2, code: 'phones', name: 'Phones', description: null, parentId: 1, parentCategoryId: 1, isActive: true, rowVersion: 'AAAAAAAAAAI=' };
const child = { id: 3, code: 'mobile', name: 'Mobile', description: 'Description', parentId: 2, parentCategoryId: 2, isActive: true, rowVersion: 'AAAAAAAAAAM=' };
const inactive = { id: 4, code: 'other', name: 'Other', description: null, parentId: 1, parentCategoryId: 1, isActive: false, rowVersion: 'AAAAAAAAAAQ=' };
const data = [root, parent, child, inactive];
function setup() {
  const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 }); let version = 1;
  TestBed.configureTestingModule({ imports: [AdminCategoriesComponent], providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => version, isAdminSignedIn: () => session().status === 'authenticated' && (session() as any).role === 'Admin', invalidate: vi.fn() } }] });
  TestBed.inject(ApiAccessToken).set('test-token');
  const fixture = TestBed.createComponent(AdminCategoriesComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl); fixture.detectChanges();
  return { fixture, component: fixture.componentInstance as any, http, urls, session, switchBeforeEffect: () => { version++; session.set({ status: 'authenticated', role: 'Admin', userId: 'other', expiresAt: Date.now() + 60000 }); }, switchSession: () => { version++; session.set({ status: 'invalidated' }); fixture.detectChanges(); } };
}
function list(http: HttpTestingController, urls: ApiUrl) { return http.expectOne(urls.resolve('admin/categories')); }
function detail(http: HttpTestingController, urls: ApiUrl, id: number) { return http.expectOne(urls.resolve(`admin/categories/${id}`)); }

describe('Admin category management', () => {
  it.each(['create', 'update', 'deactivate', 'reactivate'])('does not dispatch stale %s after a same-role switch before effects', action => {
    const { fixture, component: c, http, urls, switchBeforeEffect } = setup(); list(http, urls).flush(data);
    if (action === 'create') { c.name.set('New'); c.parentId.set(1); c.prepareSave(); }
    else { const item = action === 'reactivate' ? inactive : child; c.view(item.id); detail(http, urls, item.id).flush(item); if (action === 'update') { c.edit(); c.prepareSave(); } else c.prepareStatus(action); }
    expect(c.confirmation()).not.toBeNull(); switchBeforeEffect(); c.submit();
    expect(http.match(r => r.method !== 'GET')).toHaveLength(0); fixture.destroy(); http.verify();
  });
  it('keeps the draft and confirmation when the same session refreshes', () => {
    const { fixture, component: c, http, urls, session } = setup(); list(http, urls).flush(data);
    c.name.set('New'); c.parentId.set(1); c.prepareSave();
    session.set({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 120000 }); fixture.detectChanges();
    expect(c.name()).toBe('New'); expect(c.confirmation()).toBe('save'); c.submit();
    const request = list(http, urls); expect(request.request.method).toBe('POST'); request.flush({}, { status: 409, statusText: 'Conflict' }); fixture.destroy(); http.verify();
  });
  it('renders authenticated hierarchy and loads parent and child details', () => {
    const { fixture, component: c, http, urls } = setup();
    expect(fixture.nativeElement.textContent).toContain('Loading categories'); const request = list(http, urls); expect(request.request.headers.get('Authorization')).toBe('Bearer test-token'); request.flush(data); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Electronics'); expect(fixture.nativeElement.textContent).toContain('Mobile'); expect(c.rows().map((r: any) => [r.category.id, r.depth])).toEqual([[1, 0], [2, 1], [3, 2], [4, 1]]);
    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[]; buttons.find(b => b.textContent?.trim() === 'View')!.click();
    detail(http, urls, 1).flush(root); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Children:'); expect(fixture.nativeElement.textContent).not.toContain('Delete');
    c.view(3); const get = detail(http, urls, 3); expect(get.request.method).toBe('GET'); get.flush(child); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('View parent');
    fixture.destroy(); http.verify();
  });
  it('creates a category with exact body and blocks invalid parents, invalid input and duplicate submission', () => {
    const { fixture, component: c, http, urls } = setup(); list(http, urls).flush(data);
    c.name.set(' New '); c.code.set('bad code'); c.parentId.set(1); c.prepareSave(); expect(c.error()).toContain('valid lowercase');
    c.code.set('new-code'); c.parentId.set(3); c.prepareSave(); expect(c.error()).toContain('eligible parent');
    c.parentId.set(2); c.description.set(' Detail '); c.prepareSave(); expect(c.confirmation()).toBe('save'); c.submit(); c.submit();
    const create = list(http, urls); expect(create.request.method).toBe('POST'); expect(create.request.body).toEqual({ name: 'New', code: 'new-code', description: 'Detail', parentId: 2 });
    create.flush({ ...child, id: 5, code: 'new-code', name: 'New' }); list(http, urls).flush(data); detail(http, urls, 5).flush({ ...child, id: 5, code: 'new-code', name: 'New' }); expect(c.message()).toContain('saved');
    fixture.destroy(); http.verify();
  });
  it('updates using the fetched row version and handles conflict without retry', () => {
    const { fixture, component: c, http, urls } = setup(); list(http, urls).flush(data); c.view(3); detail(http, urls, 3).flush(child); c.edit();
    expect(c.parentOptions().map((p: any) => p.id)).toEqual([1, 2]); c.parentId.set(4); c.prepareSave(); expect(c.error()).toContain('eligible parent');
    c.parentId.set(2); c.name.set('Changed'); c.prepareSave(); c.submit(); const update = detail(http, urls, 3); expect(update.request.method).toBe('PUT'); expect(update.request.body).toEqual({ name: 'Changed', description: 'Description', parentId: 2, isActive: true, rowVersion: child.rowVersion });
    update.flush({}, { status: 409, statusText: 'Conflict' }); expect(c.error()).toContain('changed'); http.expectNone(urls.resolve('admin/categories/3')); fixture.destroy(); http.verify();
  });
  it('confirms status actions, restricts root and handles success and validation errors', () => {
    const { fixture, component: c, http, urls } = setup(); list(http, urls).flush(data); c.view(1); detail(http, urls, 1).flush(root); c.prepareStatus('deactivate'); expect(c.confirmation()).toBeNull();
    c.view(3); detail(http, urls, 3).flush(child); c.prepareStatus('deactivate'); c.submit(); const deactivate = http.expectOne(urls.resolve('admin/categories/3/deactivate')); expect(deactivate.request.method).toBe('PATCH'); expect(deactivate.request.body).toBeNull(); deactivate.flush({ ...child, isActive: false });
    list(http, urls).flush(data); detail(http, urls, 3).flush({ ...child, isActive: false }); c.prepareStatus('reactivate'); c.submit(); const reactivate = http.expectOne(urls.resolve('admin/categories/3/reactivate')); expect(reactivate.request.method).toBe('PATCH'); reactivate.flush({}, { status: 400, statusText: 'Bad Request' }); expect(c.error()).toContain('parent');
    fixture.destroy(); http.verify();
  });
  it('handles empty, forbidden, retry and stale responses after session changes', () => {
    const { fixture, component: c, http, urls, switchSession } = setup(); const old = list(http, urls); c.load(); const latest = list(http, urls); latest.flush({}, { status: 403, statusText: 'Forbidden' }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('not authorized'); old.flush(data); expect(c.categories()).toEqual([]);
    c.load(); list(http, urls).flush([]); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No categories found');
    c.load(); list(http, urls).flush(data); c.view(2); const stale = detail(http, urls, 2); switchSession(); stale.flush(parent); expect(c.selected()).toBeNull(); c.prepareStatus('deactivate'); c.submit(); http.expectNone(urls.resolve('admin/categories/2/deactivate'));
    fixture.destroy(); http.verify();
  });
  it('refreshes after a successful edit and reactivation and ignores a late mutation after sign-out', () => {
    const { fixture, component: c, http, urls, switchSession } = setup(); list(http, urls).flush(data);
    c.view(3); detail(http, urls, 3).flush(child); c.edit(); c.name.set('Updated'); c.prepareSave(); c.submit();
    detail(http, urls, 3).flush({ ...child, name: 'Updated', rowVersion: 'AAAAAAAAAAU=' }); list(http, urls).flush(data); detail(http, urls, 3).flush({ ...child, name: 'Updated', rowVersion: 'AAAAAAAAAAU=' }); expect(c.selected().name).toBe('Updated');
    c.view(4); detail(http, urls, 4).flush(inactive); c.prepareStatus('reactivate'); c.submit(); http.expectOne(urls.resolve('admin/categories/4/reactivate')).flush({ ...inactive, isActive: true }); list(http, urls).flush(data); detail(http, urls, 4).flush({ ...inactive, isActive: true });
    c.prepareStatus('deactivate'); c.submit(); const late = http.expectOne(urls.resolve('admin/categories/4/deactivate')); switchSession(); late.flush(inactive); expect(c.selected()).toBeNull(); expect(c.message()).toBe(''); http.expectNone(urls.resolve('admin/categories')); fixture.destroy(); http.verify();
  });
});
