import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService, SessionState } from '../../../../core/services/auth.service';
import { AdminDashboardComponent } from './dashboard';
describe('Admin dashboard', () => {
  it('uses bounded authoritative metadata, marks unavailable values and discards stale account data', () => {
    const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 }); let version = 1;
    TestBed.configureTestingModule({ imports: [AdminDashboardComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: AuthService, useValue: { session, sessionVersion: () => version, isAdminSignedIn: () => session().status === 'authenticated' } }] });
    const fixture = TestBed.createComponent(AdminDashboardComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl); fixture.detectChanges(); const c = fixture.componentInstance as any;
    const user = http.expectOne(r => r.url === urls.resolve('admin/users')); expect(user.request.params.get('role')).toBe('Buyer'); expect(user.request.params.get('pageSize')).toBe('1'); user.flush({ totalCount: 17 });
    const all = http.expectOne(r => r.url === urls.resolve('admin/suppliers') && !r.params.has('approvalStatus')); expect(all.request.params.get('pageSize')).toBe('1'); all.flush({ totalCount: 8 });
    const pending = http.expectOne(r => r.url === urls.resolve('admin/suppliers') && r.params.get('approvalStatus') === '1'); pending.flush({ totalCount: 3 });
    const images = http.expectOne(r => r.url === urls.resolve('admin/products/images/pending')); expect(images.request.params.get('pageSize')).toBe('1'); images.flush({ totalCount: 4 }); fixture.detectChanges();
    const content = fixture.nativeElement.textContent; expect(content).toContain('Buyer accounts'); expect(content).toContain('17'); expect(content).toContain('Pending product images'); expect(content).toContain('4'); expect(content).toContain('Revenue, sales, total products, orders and recent activity are unavailable');
    c.load(); const requests = http.match(() => true); expect(requests.length).toBe(4); requests[0].flush({}, { status: 403, statusText: 'Forbidden' }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Unavailable');
    version++; session.set({ status: 'invalidated' }); fixture.detectChanges(); for (const request of requests.slice(1)) request.flush({ totalCount: 999 }); expect(c.metrics()).toEqual([]); fixture.destroy(); http.verify();
  });
});
