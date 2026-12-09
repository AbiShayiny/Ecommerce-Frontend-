import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from '../../../../core/api/api-auth.interceptor';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService, SessionState } from '../../../../core/services/auth.service';
import { AdminSuppliersComponent } from './suppliers';

const supplier = { id: 42, accountEmail: 'supplier@example.test', businessName: 'Example', businessRegistrationNumber: null, businessType: null, ownerContactName: 'Owner', phone: '123', businessOfficialMail: null, district: 'Colombo', approvalStatus: 1, isActive: true, rejectionReason: null, businessAddress: 'Address', cityOrTown: null, companyDescription: null, ownerMobileNumber: null, selectedCategories: [{ categoryId: 1, categoryName: 'Electronics', isActive: true }], reviewHistory: [] };
const page = { items: [supplier], page: 1, pageSize: 20, totalCount: 21, totalPages: 2, hasPreviousPage: false, hasNextPage: true };

describe('Admin supplier management', () => {
  it.each(['approve','reject'])('does not dispatch an old %s decision before reset effects', action => {
    const session=signal<SessionState>({status:'authenticated',role:'Admin',userId:'a',expiresAt:Date.now()+60000}); let version=1;
    TestBed.configureTestingModule({imports:[AdminSuppliersComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>version,isAdminSignedIn:()=>session().status==='authenticated'}}]});
    const fixture=TestBed.createComponent(AdminSuppliersComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl); fixture.detectChanges(); const c=fixture.componentInstance as any;
    http.expectOne(r=>r.url===urls.resolve('admin/suppliers')).flush(page); c.inspect(42); http.expectOne(urls.resolve('admin/suppliers/42')).flush(supplier); c.confirm(action); c.reason.set('Reason');
    version++; session.set({status:'authenticated',role:'Admin',userId:'b',expiresAt:Date.now()+60000}); c.submit(); http.expectNone(r=>r.method==='POST'); fixture.destroy(); http.verify();
  });
  it('connects listing, filters, pagination, pending listing and details with bearer authorization', () => {
    const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 });
    TestBed.configureTestingModule({ imports: [AdminSuppliersComponent], providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => 1, isAdminSignedIn: () => true, invalidate: vi.fn() } }] });
    TestBed.inject(ApiAccessToken).set('test-token');
    const http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl), fixture = TestBed.createComponent(AdminSuppliersComponent); fixture.detectChanges();
    const c = fixture.componentInstance as any;
    const first = http.expectOne(r => r.url === urls.resolve('admin/suppliers')); expect(first.request.headers.get('Authorization')).toBe('Bearer test-token'); expect(first.request.params.get('pageSize')).toBe('20'); first.flush(page); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Example');
    c.businessName.set(' Exam '); c.email.set(' supplier@ '); c.status.set('1'); c.active.set('true'); c.filter();
    const filter = http.expectOne(r => r.url === urls.resolve('admin/suppliers')); expect(filter.request.params.get('businessName')).toBe('Exam'); expect(filter.request.params.get('accountEmail')).toBe('supplier@'); expect(filter.request.params.get('approvalStatus')).toBe('1'); expect(filter.request.params.get('isActive')).toBe('true'); filter.flush(page);
    c.go(2); const next = http.expectOne(r => r.url === urls.resolve('admin/suppliers')); expect(next.request.params.get('page')).toBe('2'); next.flush({ ...page, items: [], page: 2, hasNextPage: false }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No suppliers found');
    c.changeMode('pending'); const pending = http.expectOne(urls.resolve('admin/suppliers/pending')); pending.flush([{ id: 42, email: supplier.accountEmail, businessName: 'Example', ownerContactName: 'Owner', approvalStatus: 1 }]); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain(supplier.accountEmail);
    c.inspect(42); http.expectOne(urls.resolve('admin/suppliers/42')).flush(supplier); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Electronics'); expect(fixture.nativeElement.textContent).toContain('Address');
    const preview = fixture.nativeElement.querySelector('app-supplier-document-preview'); expect(preview).not.toBeNull(); preview.querySelector('button').click(); http.expectOne(urls.resolve('admin/suppliers/42/documents/NicFront')).flush(new Blob([]), { status: 404, statusText: 'Not Found' }); fixture.detectChanges(); expect(preview.textContent).toContain('not found');
    fixture.destroy(); http.verify();
  });
  it('validates and confirms decisions, prevents duplicates, handles conflicts and refreshes success', () => {
    const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 });
    TestBed.configureTestingModule({ imports: [AdminSuppliersComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => 1, isAdminSignedIn: () => true } }] });
    const http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl), fixture = TestBed.createComponent(AdminSuppliersComponent); fixture.detectChanges(); const c = fixture.componentInstance as any;
    http.expectOne(r => r.url === urls.resolve('admin/suppliers')).flush(page); c.inspect(42); http.expectOne(urls.resolve('admin/suppliers/42')).flush(supplier);
    c.confirm('reject'); c.reason.set('  '); c.submit(); expect(c.mutationError()).toContain('reason'); http.expectNone(urls.resolve('admin/suppliers/42/reject'));
    c.reason.set('x'.repeat(1001)); c.submit(); http.expectNone(urls.resolve('admin/suppliers/42/reject'));
    c.reason.set('  incomplete  '); c.submit(); c.submit(); const reject = http.expectOne(urls.resolve('admin/suppliers/42/reject')); expect(reject.request.method).toBe('POST'); expect(reject.request.body).toEqual({ rejectionReason: 'incomplete' }); reject.flush({}, { status: 409, statusText: 'Conflict' }); expect(c.mutationError()).toContain('documents'); http.expectNone(urls.resolve('admin/suppliers/42/reject'));
    c.decision.set(null); c.confirm('approve'); c.submit(); const approve = http.expectOne(urls.resolve('admin/suppliers/42/approve')); expect(approve.request.method).toBe('POST'); expect(approve.request.body).toBeNull(); approve.flush({ id: 42, approvalStatus: 2 });
    http.expectOne(r => r.url === urls.resolve('admin/suppliers')).flush({ ...page, items: [{ ...supplier, approvalStatus: 2 }] }); http.expectOne(urls.resolve('admin/suppliers/42')).flush({ ...supplier, approvalStatus: 2 });
    expect(c.feedback()).toContain('approved'); c.confirm('reject'); expect(c.decision()).toBeNull(); c.submit(); http.expectNone(urls.resolve('admin/suppliers/42/reject'));
    fixture.destroy(); http.verify();
  });
  it('ignores stale lists and responses after an account switch, and supports error retry', () => {
    const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 }); let version = 1;
    TestBed.configureTestingModule({ imports: [AdminSuppliersComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => version, isAdminSignedIn: () => session().status === 'authenticated' } }] });
    const http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl), fixture = TestBed.createComponent(AdminSuppliersComponent); fixture.detectChanges(); const c = fixture.componentInstance as any;
    const old = http.expectOne(r => r.url === urls.resolve('admin/suppliers')); expect(fixture.nativeElement.textContent).toContain('Loading suppliers'); c.filter();
    const current = http.expectOne(r => r.url === urls.resolve('admin/suppliers')); current.flush({}, { status: 403, statusText: 'Forbidden' }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('not authorized');
    old.flush(page); expect(c.rows()).toEqual([]); c.load(); http.expectOne(r => r.url === urls.resolve('admin/suppliers')).flush(page);
    c.inspect(42); const detail = http.expectOne(urls.resolve('admin/suppliers/42')); version++; session.set({ status: 'invalidated' }); fixture.detectChanges(); detail.flush(supplier); expect(c.detail()).toBeNull(); c.confirm('approve'); c.submit(); http.expectNone(urls.resolve('admin/suppliers/42/approve'));
    fixture.destroy(); http.verify();
  });
  it('refreshes after rejection and discards a mutation response from an old session', () => {
    const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 }); let version = 1;
    TestBed.configureTestingModule({ imports: [AdminSuppliersComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => version, isAdminSignedIn: () => session().status === 'authenticated' } }] });
    const http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl), fixture = TestBed.createComponent(AdminSuppliersComponent); fixture.detectChanges(); const c = fixture.componentInstance as any;
    http.expectOne(r => r.url === urls.resolve('admin/suppliers')).flush(page); c.inspect(42); http.expectOne(urls.resolve('admin/suppliers/42')).flush(supplier);
    c.confirm('reject'); c.reason.set('Missing information'); c.submit(); http.expectOne(urls.resolve('admin/suppliers/42/reject')).flush({ id: 42, approvalStatus: 3 });
    http.expectOne(r => r.url === urls.resolve('admin/suppliers')).flush(page); http.expectOne(urls.resolve('admin/suppliers/42')).flush({ ...supplier, approvalStatus: 3, rejectionReason: 'Missing information' });
    expect(c.feedback()).toContain('rejected'); c.confirm('approve'); expect(c.decision()).toBeNull();
    c.inspect(42); http.expectOne(urls.resolve('admin/suppliers/42')).flush(supplier); c.confirm('approve'); c.submit();
    const delayed = http.expectOne(urls.resolve('admin/suppliers/42/approve')); version++; session.set({ status: 'invalidated' }); fixture.detectChanges(); delayed.flush({ id: 42, approvalStatus: 2 });
    expect(c.feedback()).toBe(''); http.expectNone(r => r.url === urls.resolve('admin/suppliers')); fixture.destroy(); http.verify();
  });
});
