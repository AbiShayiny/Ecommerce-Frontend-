import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from './api-auth.interceptor';
import { ApiUrl } from './api-url';
import { AuthenticationApi } from './authentication-api';

describe('authentication API transport', () => {
  let api: AuthenticationApi;
  let backend: HttpTestingController;
  let urls: ApiUrl;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting()] });
    api = TestBed.inject(AuthenticationApi);
    backend = TestBed.inject(HttpTestingController);
    urls = TestBed.inject(ApiUrl);
    TestBed.inject(ApiAccessToken).set('existing-token');
  });
  afterEach(() => backend.verify());
  it('transports a mocked Google challenge and credential with the session cookie and CSRF header', () => {
    api.googleChallenge().subscribe(value => expect(value.nonce).toBe('synthetic-nonce'));
    const challenge = backend.expectOne(urls.resolve('auth/google/challenge'));
    expect(challenge.request.method).toBe('POST'); expect(challenge.request.body).toBeNull();
    expect(challenge.request.withCredentials).toBe(true); expect(challenge.request.headers.get('X-CSRF-Protection')).toBe('1');
    expect(challenge.request.headers.has('Authorization')).toBe(false);
    challenge.flush({ nonce:'synthetic-nonce', expiresAtUtc:'2026-01-01T00:00:00Z' });
    api.googleSignIn('mocked-provider-credential').subscribe(value => expect(value.userId).toBe('synthetic-user'));
    const signIn = backend.expectOne(urls.resolve('auth/google/sign-in'));
    expect(signIn.request.method).toBe('POST'); expect(signIn.request.body).toEqual({ credential:'mocked-provider-credential' });
    expect(signIn.request.withCredentials).toBe(true); expect(signIn.request.headers.get('X-CSRF-Protection')).toBe('1');
    expect(signIn.request.headers.has('Authorization')).toBe(false);
    signIn.flush({ userId:'synthetic-user', role:'Buyer', accessToken:'synthetic-access', tokenType:'Bearer', expiresIn:300 });
  });
  it('sends session calls with credentials and CSRF but without an existing bearer token', () => {
    const login = { email: 'synthetic@example.invalid', password: 'synthetic' };
    const calls: Array<() => Observable<unknown>> = [() => api.login(login), () => api.supplierLogin(login), () => api.refresh(), () => api.logout()];
    const paths = ['auth/login', 'supplier/login', 'auth/refresh', 'auth/logout'];
    calls.forEach((call, index) => {
      call().subscribe();
      const req = backend.expectOne(urls.resolve(paths[index]));
      expect(req.request.method).toBe('POST');
      expect(req.request.withCredentials).toBe(true);
      expect(req.request.headers.get('X-CSRF-Protection')).toBe('1');
      expect(req.request.headers.has('Authorization')).toBe(false);
      if (index >= 2) expect(req.request.body).toBeNull();
      req.flush({});
    });
  });
  it('sends the supplier email using the backend LoginRequest JSON contract', () => {
    api.supplierLogin({ email: '  supplier@example.test  ', password: 'secret' }).subscribe();
    const req = backend.expectOne(urls.resolve('supplier/login'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'supplier@example.test', password: 'secret' });
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.get('X-CSRF-Protection')).toBe('1');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ userId: 'supplier-id', role: 'Supplier', accessToken: 'token', tokenType: 'Bearer', expiresIn: 300 });
  });
  it('sends buyer registration and password reset without forwarding credentials or bearer tokens', () => {
    api.registerBuyer({ fullName: 'Synthetic User', email: 'synthetic@example.invalid', mobileNumber: '123456789', password: 'synthetic-password', confirmPassword: 'synthetic-password', address: 'Example', district: 'Example' }).subscribe();
    api.requestPasswordReset('synthetic@example.invalid').subscribe();
    api.confirmPasswordReset({ email: 'synthetic@example.invalid', token: 'synthetic', newPassword: 'synthetic-password', confirmPassword: 'synthetic-password' }).subscribe();
    for (const path of ['auth/register/buyer', 'auth/forgot-password', 'auth/reset-password']) {
      const req = backend.expectOne(urls.resolve(path));
      expect(req.request.withCredentials).toBe(false);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    }
  });
  it('preserves multipart bodies and does not set Content-Type or retry failures', () => {
    for (const [path, call] of [['supplier/register', () => api.registerSupplier(new FormData())], ['supplier/reapply', () => api.reapplySupplier(new FormData())]] as Array<[string, () => Observable<unknown>]>) {
      let failed = false;
      call().subscribe({ error: () => failed = true });
      const req = backend.expectOne(urls.resolve(path));
      expect(req.request.body).toBeInstanceOf(FormData);
      expect(req.request.headers.has('Content-Type')).toBe(false);
      expect(req.request.headers.has('Authorization')).toBe(false);
      expect(req.request.withCredentials).toBe(false);
      req.flush({}, { status: 503, statusText: 'Unavailable' });
      expect(failed).toBe(true);
      backend.expectNone(urls.resolve(path));
    }
  });
  it('sends the Google challenge and sign-in requests with the browser cookie but no bearer token', () => {
    api.googleChallenge().subscribe();
    const challenge = backend.expectOne(urls.resolve('auth/google/challenge'));
    expect(challenge.request.method).toBe('POST');
    expect(challenge.request.body).toBeNull();
    expect(challenge.request.withCredentials).toBe(true);
    expect(challenge.request.headers.has('Authorization')).toBe(false);
    challenge.flush({ nonce: 'n'.repeat(43), expiresAtUtc: '2026-12-13T00:00:00Z' });

    api.googleSignIn('google-id-token').subscribe();
    const signIn = backend.expectOne(urls.resolve('auth/google/sign-in'));
    expect(signIn.request.method).toBe('POST');
    expect(signIn.request.body).toEqual({ credential: 'google-id-token' });
    expect(signIn.request.withCredentials).toBe(true);
    expect(signIn.request.headers.has('Authorization')).toBe(false);
    signIn.flush({});
  });
  it('maps both reset requests exactly and never retries a failed confirmation', () => {
    const body = { email: 'synthetic@example.invalid', token: 'synthetic+/%2F', newPassword: 'synthetic-password', confirmPassword: 'synthetic-password' };
    api.requestPasswordReset(body.email).subscribe();
    const request = backend.expectOne(urls.resolve('auth/forgot-password'));
    expect(request.request.method).toBe('POST'); expect(request.request.body).toEqual({ email: body.email });
    expect(request.request.headers.has('Authorization')).toBe(false); expect(request.request.withCredentials).toBe(false); request.flush({});
    api.confirmPasswordReset(body).subscribe({ error: () => {} });
    const confirm = backend.expectOne(urls.resolve('auth/reset-password'));
    expect(confirm.request.method).toBe('POST'); expect(confirm.request.body).toEqual(body);
    expect(confirm.request.headers.has('Authorization')).toBe(false); expect(confirm.request.withCredentials).toBe(false);
    confirm.flush({}, { status: 503, statusText: 'Unavailable' }); backend.expectNone(urls.resolve('auth/reset-password'));
  });

});
