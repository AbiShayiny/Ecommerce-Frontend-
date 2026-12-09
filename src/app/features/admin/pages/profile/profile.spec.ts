import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from '../../../../core/api/api-auth.interceptor';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService, SessionState } from '../../../../core/services/auth.service';
import { AdminProfileComponent } from './profile';
const profile = { userId: 'admin-id', email: 'admin@example.test', phoneNumber: '0771234567', role: 'Admin', isActive: true };
function setup() {
  const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin-id', expiresAt: Date.now() + 60000 }); let version = 1;
  TestBed.configureTestingModule({ imports: [AdminProfileComponent], providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => version, isAdminSignedIn: () => session().status === 'authenticated' && (session() as any).role === 'Admin', invalidate: vi.fn() } }] });
  TestBed.inject(ApiAccessToken).set('token'); const http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl), fixture = TestBed.createComponent(AdminProfileComponent); fixture.detectChanges();
  return { http, urls, fixture, c: fixture.componentInstance as any, session, renew: () => { version++; session.set({ status: 'authenticated', role: 'Admin', userId: 'admin-id', expiresAt: Date.now() + 60000 }); }, switchBeforeEffect: () => { version++; session.set({ status: 'authenticated', role: 'Admin', userId: 'other', expiresAt: Date.now() + 60000 }); }, invalidate: () => { version++; session.set({ status: 'invalidated' }); fixture.detectChanges(); } };
}
describe('Admin profile', () => {
  it('does not send an old confirmation after a same-role account switch before effects', () => {
    const { http, urls, fixture, c, switchBeforeEffect } = setup(), url = urls.resolve('admin/profile');
    http.expectOne(url).flush(profile); c.prepare('remove'); switchBeforeEffect(); c.save();
    http.expectNone(url); fixture.destroy(); http.verify();
  });
  it('retains a confirmation across a same-session refresh but rejects a new session for the same account', () => {
    const { http, urls, fixture, c, session, renew } = setup(), url = urls.resolve('admin/profile');
    http.expectOne(url).flush(profile); c.prepare('remove');
    session.set({ status: 'authenticated', role: 'Admin', userId: 'admin-id', expiresAt: Date.now() + 120000 }); fixture.detectChanges();
    expect(c.decision()).toBe('remove'); http.expectNone(url);
    renew(); c.save(); http.expectNone(url); fixture.destroy(); http.verify();
  });
  it('reads profile and sends trimmed phone with confirmation, duplicate protection and refresh', () => {
    const { http, urls, fixture, c } = setup(), url = urls.resolve('admin/profile'); expect(fixture.nativeElement.textContent).toContain('Loading profile');
    const get = http.expectOne(url); expect(get.request.method).toBe('GET'); expect(get.request.headers.get('Authorization')).toBe('Bearer token'); get.flush(profile); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('admin@example.test');
    c.phone.set('  0712345678  '); c.prepare('update'); c.save(); c.save(); const put = http.expectOne(url); expect(put.request.method).toBe('PUT'); expect(put.request.body).toEqual({ phoneNumber: '0712345678' }); put.flush({ ...profile, phoneNumber: '0712345678' });
    const refreshed = http.expectOne(url); expect(refreshed.request.method).toBe('GET'); refreshed.flush({ ...profile, phoneNumber: '0712345678' }); expect(c.message()).toContain('updated'); fixture.destroy(); http.verify();
  });
  it('uses explicit null to remove a phone, rejects blanks and reports backend validation and conflicts', () => {
    const { http, urls, fixture, c } = setup(), url = urls.resolve('admin/profile'); http.expectOne(url).flush(profile); c.phone.set('  '); c.prepare('update'); expect(c.error()).toContain('Remove phone'); http.expectNone(url);
    c.prepare('remove'); c.save(); const remove = http.expectOne(url); expect(remove.request.body).toEqual({ phoneNumber: null }); remove.flush({ ...profile, phoneNumber: null }); http.expectOne(url).flush({ ...profile, phoneNumber: null }); expect(c.phone()).toBe('');
    c.phone.set('invalid'); c.prepare('update'); c.save(); http.expectOne(url).flush({}, { status: 400, statusText: 'Bad Request' }); expect(c.error()).toContain('format'); http.expectNone(url);
    c.prepare('update'); c.save(); http.expectOne(url).flush({}, { status: 409, statusText: 'Conflict' }); expect(c.error()).toContain('changed'); fixture.destroy(); http.verify();
  });
  it('handles failed reads, rejects another identity, and ignores stale responses after invalidation', () => {
    const { http, urls, fixture, c, invalidate } = setup(), url = urls.resolve('admin/profile'); const stale = http.expectOne(url); c.load(); http.expectOne(url).flush({}, { status: 403, statusText: 'Forbidden' }); expect(c.loadError()).toContain('not authorized'); stale.flush(profile); expect(c.profile()).toBeNull();
    c.load(); http.expectOne(url).flush({ ...profile, userId: 'different' }); expect(c.loadError()).toContain('verified'); c.load(); http.expectOne(url).flush(profile);
    c.prepare('remove'); c.save(); const mutation = http.expectOne(url); invalidate(); mutation.flush({ ...profile, phoneNumber: null }); expect(c.profile()).toBeNull(); expect(c.message()).toBe(''); http.expectNone(url); fixture.destroy(); http.verify();
  });
});
