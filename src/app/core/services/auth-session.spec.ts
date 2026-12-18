import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AuthenticationApi, LoginResponse } from '../api/authentication-api';
import { ApiAccessToken } from '../api/api-auth.interceptor';
import { AuthService, COOKIE_OPERATION_MARKER } from './auth.service';
import { GoogleIdentityCancelledError, GoogleIdentityService } from './google-identity.service';

const response = (role = 'Buyer'): LoginResponse => ({ userId: 'a23c7ab3-7f95-47a5-8138-a7547e730430', role, accessToken: 'test-token', tokenType: 'Bearer', expiresIn: 900 });
Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, _options: unknown, callback: () => unknown) => callback() } });

describe('real session core', () => {
  let auth: AuthService;
  let api: { login: ReturnType<typeof vi.fn>; supplierLogin: ReturnType<typeof vi.fn>; refresh: ReturnType<typeof vi.fn>; logout: ReturnType<typeof vi.fn>; googleChallenge: ReturnType<typeof vi.fn>; googleSignIn: ReturnType<typeof vi.fn> };
  let googleIdentity: { signIn: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    localStorage.removeItem(COOKIE_OPERATION_MARKER);
    api = { login: vi.fn(() => of(response())), supplierLogin: vi.fn(() => of(response('Supplier'))), refresh: vi.fn(() => of(response())), logout: vi.fn(() => of(undefined)), googleChallenge: vi.fn(() => of({ nonce: 'n'.repeat(43), expiresAtUtc: '2026-12-13T00:00:00Z' })), googleSignIn: vi.fn(() => of(response())) };
    googleIdentity = { signIn: vi.fn(() => Promise.resolve('google-id-token')) };
    TestBed.configureTestingModule({ providers: [{ provide: AuthenticationApi, useValue: api }, { provide: GoogleIdentityService, useValue: googleIdentity }] });
    auth = TestBed.inject(AuthService);
  });
  afterEach(() => localStorage.removeItem(COOKIE_OPERATION_MARKER));
  it('runs a pending buyer action after successful password sign-in', async () => {
    const action = vi.fn();
    auth.openGoogleSignIn(action);
    expect(await auth.loginBuyerSession({ email: 'x', password: 'x' })).toBe(true);
    expect(action).toHaveBeenCalledTimes(1);
  });
  it('restores a validated backend session and holds the access token only in memory', async () => {
    await auth.initialize();
    expect(auth.session().status).toBe('authenticated');
    expect(auth.isBuyerSignedIn()).toBe(true);
    expect(TestBed.inject(ApiAccessToken).get()).toBe('test-token');
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });
  it('rejects invalid responses and clears the cookie after a wrong-role login', async () => {
    api.login.mockReturnValue(of(response('Buyer')));
    expect(await auth.loginAdminSession({ email: 'x', password: 'x' })).toBe(false);
    expect(api.logout).toHaveBeenCalledTimes(2);
    expect(auth.session().status).toBe('invalidated');
    expect(TestBed.inject(ApiAccessToken).get()).toBeNull();
    api.login.mockReturnValue(of({ ...response(), accessToken: '' }));
    expect(await auth.loginBuyerSession({ email: 'x', password: 'x' })).toBe(false);
  });
  it('shares one refresh and fails closed on an invalid cookie', async () => {
    const subject = new Subject<LoginResponse>();
    api.refresh.mockReturnValue(subject);
    const a = auth.refresh(), b = auth.refresh();
    expect(a).toBe(b);
    await Promise.resolve();
    expect(api.refresh).toHaveBeenCalledTimes(1);
    subject.error(new HttpErrorResponse({ status: 401 }));
    expect(await a).toBe(false);
    expect(auth.session().status).toBe('invalidated');
  });
  it('fences a late refresh and waits for it before sending logout', async () => {
    const subject = new Subject<LoginResponse>();
    api.refresh.mockReturnValue(subject);
    const refreshing = auth.refresh();
    await Promise.resolve();
    const logout = auth.logout();
    expect(api.logout).not.toHaveBeenCalled();
    subject.next(response()); subject.complete();
    expect(await refreshing).toBe(false);
    expect(await logout).toBe(true);
    expect(auth.session().status).toBe('unauthenticated');
    expect(TestBed.inject(ApiAccessToken).get()).toBeNull();
  });
  it('does not retry a refresh with an uncertain network outcome', async () => {
    api.refresh.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(await auth.refresh()).toBe(false);
    expect(await auth.refresh()).toBe(false);
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });
  it('does not let legacy mock methods authenticate', () => {
    expect(auth.loginAdmin('x@example.test', 'x').ok).toBe(false);
    expect(auth.loginSupplier('x@example.test', 'x').ok).toBe(false);
    auth.signInBuyerWithGoogle('x@example.test', 'x');
    expect(auth.isBuyerSignedIn()).toBe(false);
    expect(auth.isAdminSignedIn()).toBe(false);
    expect(auth.isApprovedSupplier()).toBe(false);
  });
  it('completes Google challenge, browser credential, backend sign-in, and Buyer session acceptance', async () => {
    expect(await auth.loginWithGoogle()).toEqual({ ok: true });
    expect(api.googleChallenge).toHaveBeenCalledOnce();
    expect(googleIdentity.signIn).toHaveBeenCalledWith('n'.repeat(43));
    expect(api.googleSignIn).toHaveBeenCalledWith('google-id-token');
    expect(auth.isBuyerSignedIn()).toBe(true);
    expect(TestBed.inject(ApiAccessToken).get()).toBe('test-token');
  });
  it('rejects a delayed Google challenge after the session changes', async () => {
    const challenge = new Subject<{ nonce: string; expiresAtUtc: string }>();
    api.googleChallenge.mockReturnValue(challenge);
    const callback = vi.fn(); auth.openGoogleSignIn(callback);
    const attempt = auth.loginWithGoogle();
    await vi.waitFor(() => expect(api.googleChallenge).toHaveBeenCalledOnce());
    auth.invalidate();
    challenge.next({ nonce: 'n'.repeat(43), expiresAtUtc: '2026-12-13T00:00:00Z' }); challenge.complete();
    expect((await attempt).ok).toBe(false);
    expect(googleIdentity.signIn).not.toHaveBeenCalled();
    expect(api.googleSignIn).not.toHaveBeenCalled();
    expect(callback).not.toHaveBeenCalled();
  });
  it('rejects a delayed provider callback after an account change and blocks duplicate attempts', async () => {
    let resolve!: (credential: string) => void;
    googleIdentity.signIn.mockReturnValue(new Promise<string>(done => { resolve = done; }));
    const callback = vi.fn(); auth.openGoogleSignIn(callback);
    const attempt = auth.loginWithGoogle();
    await vi.waitFor(() => expect(googleIdentity.signIn).toHaveBeenCalledOnce());
    expect((await auth.loginWithGoogle()).ok).toBe(false);
    const login = auth.loginAdminSession({ email: 'admin@example.invalid', password: 'password' });
    api.login.mockReturnValue(of(response('Admin')));
    resolve('stale-token');
    expect((await attempt).ok).toBe(false);
    expect(await login).toBe(true);
    expect(api.googleSignIn).not.toHaveBeenCalled();
    expect(callback).not.toHaveBeenCalled();
    expect(auth.isAdminSignedIn()).toBe(true);
  });
  it('rejects a late Google credential response and clears its stale cookie', async () => {
    const pending = new Subject<LoginResponse>(); api.googleSignIn.mockReturnValue(pending);
    const callback = vi.fn(); auth.openGoogleSignIn(callback);
    const attempt = auth.loginWithGoogle();
    await vi.waitFor(() => expect(api.googleSignIn).toHaveBeenCalledOnce());
    auth.invalidate(); pending.next(response()); pending.complete();
    expect((await attempt).ok).toBe(false);
    expect(auth.isBuyerSignedIn()).toBe(false);
    expect(callback).not.toHaveBeenCalled();
    expect(api.logout).toHaveBeenCalledTimes(2);
  });
  it('handles Google cancellation, invalid token, origin denial, rate limiting, and network failure', async () => {
    googleIdentity.signIn.mockRejectedValueOnce(new GoogleIdentityCancelledError());
    expect(await auth.loginWithGoogle()).toEqual({ ok: false, reason: 'cancelled' });

    api.googleSignIn.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401 })));
    expect(await auth.loginWithGoogle()).toEqual({ ok: false, reason: 'credentials' });

    api.googleChallenge.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 403 })));
    expect(await auth.loginWithGoogle()).toEqual({ ok: false, reason: 'forbidden' });

    api.googleChallenge.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 429 })));
    expect(await auth.loginWithGoogle()).toEqual({ ok: false, reason: 'rate-limit' });

    api.googleChallenge.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(await auth.loginWithGoogle()).toEqual({ ok: false, reason: 'unavailable' });
    expect(await auth.loginWithGoogle()).toEqual({ ok: false, reason: 'unavailable' });
    expect(api.googleChallenge).toHaveBeenCalledTimes(5);
  });
  it('orders a new login after an in-flight refresh and discards the old result', async () => {
    const subject = new Subject<LoginResponse>();
    api.refresh.mockReturnValue(subject); api.login.mockReturnValue(of(response('Admin')));
    const refresh = auth.refresh(); await Promise.resolve();
    const login = auth.loginAdminSession({ email: 'x', password: 'x' });
    expect(api.login).not.toHaveBeenCalled();
    subject.next(response()); subject.complete();
    expect(await refresh).toBe(false);
    expect(await login).toBe(true);
    expect(auth.isAdminSignedIn()).toBe(true);
    expect(auth.isBuyerSignedIn()).toBe(false);
  });
  it('clears local state and reports failure when server logout is uncertain', async () => {
    await auth.initialize();
    api.logout.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(await auth.logout()).toBe(false);
    expect(auth.logoutNotice()).toBe('uncertain');
    expect(auth.session().status).toBe('unauthenticated');
    expect(TestBed.inject(ApiAccessToken).get()).toBeNull();
    expect(await auth.refresh()).toBe(false);
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });
  it('accepts only a validated supplier session for the supplier role', async () => {
    expect(await auth.loginSupplierSession({ email: 'x', password: 'x' })).toBe(true);
    expect(auth.isApprovedSupplier()).toBe(true);
    expect(auth.isAdminSignedIn()).toBe(false);
    expect(auth.isBuyerSignedIn()).toBe(false);
  });

  it('fails closed if cross-tab Web Locks are unavailable', async () => {
    const original = navigator.locks;
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    try {
      expect(await auth.refresh()).toBe(false);
      expect(api.refresh).not.toHaveBeenCalled();
      expect(auth.session().status).toBe('invalidated');
    } finally {
      Object.defineProperty(navigator, 'locks', { configurable: true, value: original });
    }
  });
  it('takes the shared cookie lock for a refresh', async () => {
    const lock = vi.spyOn(navigator.locks, 'request');
    expect(await auth.refresh()).toBe(true);
    expect(lock).toHaveBeenCalledWith('bidlify-session-cookie-v1', { mode: 'exclusive' }, expect.any(Function));
    lock.mockRestore();
  });

  it('invalidates local state on another tab changing the session', async () => {
    await auth.initialize();
    const channel = (auth as unknown as { channel: BroadcastChannel }).channel;
    channel.onmessage?.(new MessageEvent('message', { data: 'session-changing' }));
    expect(auth.session().status).toBe('invalidated');
    expect(TestBed.inject(ApiAccessToken).get()).toBeNull();
    expect(await auth.refresh()).toBe(false);
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });

  it('coordinates two restored tabs when logout waits behind a delayed refresh', async () => {
    const originalLocks = navigator.locks;
    const originalChannel = globalThis.BroadcastChannel;
    let tail: Promise<unknown> = Promise.resolve();
    const peers: FakeChannel[] = [];
    class FakeChannel {
      onmessage: ((event: MessageEvent) => void) | null = null;
      constructor(_name: string) { peers.push(this); }
      postMessage(data: unknown) {
        for (const peer of peers) if (peer !== this) peer.onmessage?.(new MessageEvent('message', { data }));
      }
      close() {}
    }
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, _options: unknown, callback: () => unknown) => {
      const next = tail.then(callback); tail = next.catch(() => undefined); return next;
    } } });
    vi.stubGlobal('BroadcastChannel', FakeChannel);
    try {
      const first = TestBed.runInInjectionContext(() => new AuthService());
      const second = TestBed.runInInjectionContext(() => new AuthService());
      api.refresh.mockReturnValue(of(response('Admin')));
      expect(await first.refresh()).toBe(true);
      expect(await second.refresh()).toBe(true);
      const delayed = new Subject<LoginResponse>();
      api.refresh.mockReturnValue(delayed);
      const refreshing = first.refresh();
      await new Promise(resolve => setTimeout(resolve, 0));
      const loggingOut = second.logout();
      expect(first.session().status).toBe('invalidated');
      expect(await first.refresh()).toBe(false);
      expect(api.logout).not.toHaveBeenCalled();
      delayed.next(response('Admin')); delayed.complete();
      expect(await refreshing).toBe(false);
      expect(await loggingOut).toBe(true);
      expect(first.session().status).toBe('invalidated');
      expect(second.session().status).toBe('unauthenticated');
      expect(api.refresh).toHaveBeenCalledTimes(3);
      expect(api.logout).toHaveBeenCalledTimes(2);
    } finally {
      Object.defineProperty(navigator, 'locks', { configurable: true, value: originalLocks });
      vi.stubGlobal('BroadcastChannel', originalChannel);
    }
  });

  it('does not send a queued refresh after another tab invalidates it', async () => {
    const original = navigator.locks;
    let release!: () => void;
    let tail: Promise<unknown> = new Promise<void>(resolve => { release = resolve; });
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, _options: unknown, callback: () => unknown) => {
      const next = tail.then(callback); tail = next.catch(() => undefined); return next;
    } } });
    try {
      const queued = auth.refresh();
      await Promise.resolve();
      const channel = (auth as unknown as { channel: BroadcastChannel }).channel;
      channel.onmessage?.(new MessageEvent('message', { data: 'session-changing' }));
      release();
      expect(await queued).toBe(false);
      expect(api.refresh).not.toHaveBeenCalled();
      expect(auth.session().status).toBe('invalidated');
    } finally { Object.defineProperty(navigator, 'locks', { configurable: true, value: original }); }
  });

  it('distinguishes supplier pending, rejected and a generic forbidden response', async () => {
    api.supplierLogin.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 403, error: { message: 'Supplier account is pending approval.' } })));
    api.supplierLogin.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 403, error: { message: 'Supplier account has been rejected.', rejectionReason: 'Document unreadable' } })));
    api.supplierLogin.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 403 })));
    const input = { email: 'synthetic@example.invalid', password: 'synthetic' };
    expect(await auth.loginDetailed('Supplier', input)).toEqual({ ok: false, reason: 'pending' });
    expect(await auth.loginDetailed('Supplier', input)).toEqual({ ok: false, reason: 'rejected', rejectionReason: 'Document unreadable' });
    expect(await auth.loginDetailed('Supplier', input)).toEqual({ ok: false, reason: 'forbidden' });
    expect(auth.isApprovedSupplier()).toBe(false);
  });
  it('classifies invalid credentials and rate limits without account disclosure', async () => {
    api.login.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401 })));
    api.login.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 429 })));
    const input = { email: 'synthetic@example.invalid', password: 'synthetic' };
    expect(await auth.loginDetailed('Admin', input)).toEqual({ ok: false, reason: 'credentials' });
    expect(await auth.loginDetailed('Buyer', input)).toEqual({ ok: false, reason: 'rate-limit' });
  });

  it('clears the previous session before sending Buyer credentials', async () => {
    const sequence: string[] = [];
    api.logout.mockImplementation(() => { sequence.push('logout'); return of(undefined); });
    api.login.mockImplementation(() => { sequence.push('login'); return of(response()); });
    expect(await auth.loginDetailed('Buyer', { email: 'buyer@example.invalid', password: 'synthetic' })).toEqual({ ok: true });
    expect(sequence).toEqual(['logout', 'login']);
  });

  it('does not submit new credentials when previous-cookie cleanup fails', async () => {
    api.logout.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const result = await auth.loginDetailed('Buyer', { email: 'synthetic@example.invalid', password: 'synthetic' });
    expect(result).toEqual({ ok: false, reason: 'session-uncertain' });
    expect(api.login).not.toHaveBeenCalled();
    expect(auth.isBuyerSignedIn()).toBe(false);
  });

  it('blocks another tab or reloaded page after an uncertain cookie operation', async () => {
    api.refresh.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(await auth.refresh()).toBe(false);
    expect(localStorage.getItem(COOKIE_OPERATION_MARKER)).toBe('pending');
    const anotherTab = TestBed.runInInjectionContext(() => new AuthService());
    api.refresh.mockReturnValue(of(response()));
    expect(await anotherTab.refresh()).toBe(false);
    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(anotherTab.session().status).toBe('invalidated');
  });

  it('reconciles an uncertain refresh only after acquiring the shared lock and confirming logout', async () => {
    const sequence: string[] = [];
    api.refresh.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(await auth.refresh()).toBe(false);
    expect(localStorage.getItem(COOKIE_OPERATION_MARKER)).toBe('pending');
    api.logout.mockImplementation(() => { sequence.push('logout'); return of(undefined); });
    api.login.mockImplementation(() => { sequence.push('login'); return of(response()); });

    expect(await auth.loginDetailed('Buyer', { email: 'buyer@example.invalid', password: 'synthetic' })).toEqual({ ok: true });
    expect(sequence).toEqual(['logout', 'login']);
    expect(localStorage.getItem(COOKIE_OPERATION_MARKER)).toBeNull();
    expect(auth.isBuyerSignedIn()).toBe(true);
  });

  it('retains an unresolved marker and blocks login when recovery logout is not confirmed', async () => {
    api.refresh.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(await auth.refresh()).toBe(false);
    api.logout.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const result = await auth.loginDetailed('Buyer', { email: 'buyer@example.invalid', password: 'synthetic' });
    expect(result).toEqual({ ok: false, reason: 'session-uncertain' });
    expect(api.login).not.toHaveBeenCalled();
    expect(localStorage.getItem(COOKIE_OPERATION_MARKER)).toBe('pending');
  });

  it('waits for another tab to release the shared lock before reconciling a pending marker', async () => {
    const originalLocks = navigator.locks;
    let tail: Promise<unknown> = Promise.resolve();
    let release!: () => void;
    const active = new Promise<void>(resolve => { release = resolve; });
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, _options: unknown, callback: () => unknown) => {
      const next = tail.then(callback); tail = next.catch(() => undefined); return next;
    } } });
    try {
      const anotherTabOperation = navigator.locks.request('bidlify-session-cookie-v1', { mode: 'exclusive' }, () => active);
      await new Promise(resolve => setTimeout(resolve, 0));
      localStorage.setItem(COOKIE_OPERATION_MARKER, 'pending');
      const login = auth.loginDetailed('Buyer', { email: 'buyer@example.invalid', password: 'synthetic' });
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(api.logout).not.toHaveBeenCalled();
      expect(api.login).not.toHaveBeenCalled();
      release();
      await anotherTabOperation;
      expect(await login).toEqual({ ok: true });
      expect(api.logout).toHaveBeenCalledOnce();
      expect(api.login).toHaveBeenCalledOnce();
    } finally { release(); Object.defineProperty(navigator, 'locks', { configurable: true, value: originalLocks }); }
  });

  it('retains the marker while a refresh is in flight and clears it after a definite result', async () => {
    const pending = new Subject<LoginResponse>(); api.refresh.mockReturnValue(pending);
    const flight = auth.refresh(); await Promise.resolve();
    expect(localStorage.getItem(COOKIE_OPERATION_MARKER)).toBe('pending');
    pending.next(response()); pending.complete(); expect(await flight).toBe(true);
    expect(localStorage.getItem(COOKIE_OPERATION_MARKER)).toBeNull();
  });

  it('does not let a waiting tab use the cookie after an uncertain in-flight refresh', async () => {
    const original = navigator.locks;
    let tail: Promise<unknown> = Promise.resolve();
    const locks = { request: (_name: string, _options: unknown, callback: () => unknown) => {
      const next = tail.then(callback); tail = next.catch(() => undefined); return next;
    } };
    Object.defineProperty(navigator, 'locks', { configurable: true, value: locks });
    try {
      const pending = new Subject<LoginResponse>(); api.refresh.mockReturnValue(pending);
      const anotherTab = TestBed.runInInjectionContext(() => new AuthService());
      const first = auth.refresh(), second = anotherTab.refresh();
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(api.refresh).toHaveBeenCalledTimes(1);
      pending.error(new HttpErrorResponse({ status: 0 }));
      expect(await first).toBe(false); expect(await second).toBe(false);
      expect(api.refresh).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem(COOKIE_OPERATION_MARKER)).toBe('pending');
    } finally { Object.defineProperty(navigator, 'locks', { configurable: true, value: original }); }
  });
  it('fails closed before sending when the recovery marker cannot be written', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('storage unavailable'); });
    try { expect(await auth.refresh()).toBe(false); expect(api.refresh).not.toHaveBeenCalled(); }
    finally { write.mockRestore(); }
  });

  it('does not report an expired session as authenticated when time advances', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000);
    try {
      await auth.initialize(); expect(auth.isBuyerSignedIn()).toBe(true);
      now.mockReturnValue(1_000 + 901_000);
      expect(auth.isBuyerSignedIn()).toBe(false);
    } finally { now.mockRestore(); }
  });

});
