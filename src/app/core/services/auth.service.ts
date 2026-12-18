import { Injectable, Injector, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ApiUrl } from '../api/api-url';
import { firstValueFrom } from 'rxjs';
import { AuthenticationApi, LoginRequest, LoginResponse } from '../api/authentication-api';
import { ApiAccessToken } from '../api/api-auth.interceptor';
import { CartService } from './cart.service';
import { AdminUser, BuyerUser, SupplierUser } from '../models';
import { GoogleIdentityCancelledError, GoogleIdentityService } from './google-identity.service';

export const COOKIE_OPERATION_MARKER = 'bidlify-cookie-operation-pending-v1';
export type SessionRole = 'Admin' | 'Buyer' | 'Supplier';
export type LoginResult = { ok: true } | { ok: false; reason: 'credentials' | 'pending' | 'rejected' | 'forbidden' | 'rate-limit' | 'unavailable' | 'session-uncertain' | 'mismatch' | 'cancelled'; rejectionReason?: string };

export type SessionState = { status: 'initializing' | 'unauthenticated' | 'invalidated' } |
  { status: 'authenticated'; userId: string; role: SessionRole; expiresAt: number };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly injector = inject(Injector);
  private readonly token = inject(ApiAccessToken);
  private readonly cart = inject(CartService);
  private readonly googleIdentity = inject(GoogleIdentityService);
  private readonly state = signal<SessionState>({ status: 'initializing' });
  readonly session = this.state.asReadonly();
  // Legacy display data is never used as authentication or populated from mock identities.
  readonly currentBuyer = signal<BuyerUser | null>(null);
  readonly currentSupplier = signal<SupplierUser | null>(null);
  readonly currentAdmin = signal<AdminUser | null>(null);
  readonly googleModalOpen = signal(false);
  readonly logoutNotice = signal<'none' | 'pending' | 'sent' | 'uncertain'>('none');
  readonly isBuyerSignedIn = () => this.hasRole('Buyer');
  readonly isApprovedSupplier = () => this.hasRole('Supplier');
  readonly isAdminSignedIn = () => this.hasRole('Admin');
  private generation = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private initialization?: Promise<void>;
  private refreshInFlight?: Promise<boolean>;
  private uncertain = false;
  private googleAfterSignIn?: () => void;
  private googleInFlight = false;
  private crossTabInvalidated = false;
  private readonly channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('bidlify-session-v1');

  constructor() {
    if (this.channel) this.channel.onmessage = event => {
      if (event.data === 'session-changing' || event.data === 'session-uncertain') {
        this.crossTabInvalidated = true;
        if (event.data === 'session-uncertain') this.uncertain = true;
        this.generation++; this.clear('invalidated');
      }
    };
  }
  private get api(): AuthenticationApi { return this.injector.get(AuthenticationApi); }
  sessionVersion(): number { return this.generation; }
  revalidateCurrentSession(version: number): void {
    const session = this.state();
    if (this.generation !== version || session.status !== 'authenticated') return;
    const url = this.injector.get(ApiUrl).resolve(`${session.role.toLowerCase()}/profile`);
    // The interceptor refreshes or invalidates revoked sessions; do not log out an unrelated account.
    this.injector.get(HttpClient).get(url).subscribe({ error: () => {} });
  }
  invalidate(): void { this.generation++; this.clear('invalidated'); this.announce(); }
  private hasRole(role: SessionRole): boolean {
    const s = this.state();
    return s.status === 'authenticated' && s.role === role && s.expiresAt > Date.now();
  }
  private clear(status: 'unauthenticated' | 'invalidated'): void {
    this.token.set(null);
    this.cart.clearCart();
    this.currentBuyer.set(null); this.currentSupplier.set(null); this.currentAdmin.set(null);
    this.state.set({ status });
  }
  private announce(): void { this.channel?.postMessage('session-changing'); }
  private serialized(work: (reconciled?: boolean) => Promise<boolean>, recoverUncertain = false): Promise<boolean> {
    const execute = async () => {
      const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
      if (!locks || !this.channel) { this.uncertain = true; this.clear('invalidated'); return false; }
      return locks.request('bidlify-session-cookie-v1', { mode: 'exclusive' }, async () => {
        // A non-sensitive marker remains if a tab closes or the outcome is uncertain.
        // It is checked under the shared lock before another tab can use the cookie.
        let reconciled = false;
        try {
          const recoveryRequired = this.uncertain || localStorage.getItem(COOKIE_OPERATION_MARKER) !== null;
          if (recoveryRequired && !recoverUncertain) {
            this.uncertain = true; this.clear('invalidated'); return false;
          }
          if (recoveryRequired) {
            // Owning the exclusive lock proves no other tab is currently using the shared cookie.
            // A successful existing logout endpoint resolves any possibly committed cookie state.
            try { await firstValueFrom(this.api.logout()); }
            catch { this.uncertain = true; this.clear('invalidated'); this.channel?.postMessage('session-uncertain'); return false; }
            try { localStorage.removeItem(COOKIE_OPERATION_MARKER); }
            catch { this.uncertain = true; this.clear('invalidated'); this.channel?.postMessage('session-uncertain'); return false; }
            this.uncertain = false;
            this.crossTabInvalidated = false;
            reconciled = true;
          }
          localStorage.setItem(COOKIE_OPERATION_MARKER, 'pending');
        } catch { this.uncertain = true; this.clear('invalidated'); return false; }
        try {
          const result = await work(reconciled);
          if (this.uncertain) { this.channel?.postMessage('session-uncertain'); return false; }
          localStorage.removeItem(COOKIE_OPERATION_MARKER);
          return result;
        } catch {
          this.uncertain = true; this.clear('invalidated'); this.channel?.postMessage('session-uncertain'); return false;
        }
      });
    };
    const next = this.queue.then(execute, execute).catch(() => { this.uncertain = true; this.clear('invalidated'); return false; });
    this.queue = next.then(() => undefined, () => undefined);
    return next;
  }
  private accept(value: LoginResponse, expected?: SessionRole): boolean {
    if (!value || typeof value.userId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.userId) ||
      !['Admin', 'Buyer', 'Supplier'].includes(value.role) || (expected && value.role !== expected) ||
      typeof value.accessToken !== 'string' || !value.accessToken.trim() || value.tokenType !== 'Bearer' ||
      !Number.isInteger(value.expiresIn) || value.expiresIn <= 0 || value.expiresIn > 86400) return false;
    this.token.set(value.accessToken);
    this.state.set({ status: 'authenticated', userId: value.userId, role: value.role as SessionRole, expiresAt: Date.now() + value.expiresIn * 1000 });
    return true;
  }
  private async clearStaleCookie(): Promise<void> {
    try { await firstValueFrom(this.api.logout()); }
    catch { this.uncertain = true; }
  }
  private isUncertain(error: unknown): boolean { return !(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500; }
  initialize(): Promise<void> {
    if (!this.initialization) this.initialization = this.refresh().then(() => undefined, () => { this.clear('invalidated'); });
    return this.initialization;
  }
  refresh(): Promise<boolean> {
    if (this.crossTabInvalidated) return Promise.resolve(false);
    if (this.refreshInFlight) return this.refreshInFlight;
    const generation = this.generation;
    const flight = this.serialized(async () => {
      if (generation !== this.generation || this.uncertain || this.crossTabInvalidated) return false;
      try {
        const response = await firstValueFrom(this.api.refresh());
        if (generation !== this.generation) { await this.clearStaleCookie(); return false; }
        if (!this.accept(response)) { this.uncertain = true; this.clear('invalidated'); return false; }
        return true;
      } catch (error) {
        if (this.isUncertain(error)) this.uncertain = true;
        if (generation === this.generation) this.clear('invalidated');
        return false;
      }
    });
    this.refreshInFlight = flight;
    void flight.finally(() => { if (this.refreshInFlight === flight) this.refreshInFlight = undefined; });
    return flight;
  }
  async loginDetailed(role: SessionRole, request: LoginRequest): Promise<LoginResult> {
    this.crossTabInvalidated = false;
    let failure: LoginResult = { ok: false, reason: 'unavailable' };
    const generation = ++this.generation;
    this.logoutNotice.set('none');
    this.clear('unauthenticated'); this.announce();
    const success = await this.serialized(async (reconciled = false) => {
      if (generation !== this.generation || this.uncertain) return false;
      try {
        // Clear any previous shared refresh cookie before changing account, even if the next login fails.
        if (!reconciled) await firstValueFrom(this.api.logout());
        if (generation !== this.generation) return false;
        const response = await firstValueFrom(role === 'Supplier' ? this.api.supplierLogin(request) : this.api.login(request));
        if (generation !== this.generation) { await this.clearStaleCookie(); return false; }
        if (this.accept(response, role)) {
          if (role === 'Buyer') {
            const afterSignIn = this.googleAfterSignIn;
            this.googleAfterSignIn = undefined;
            try { afterSignIn?.(); } catch { /* A post-login UI action must not undo authentication. */ }
          }
          return true;
        }
        // A successful wrong-role or malformed login may already have installed a cookie.
        try { await firstValueFrom(this.api.logout()); failure = { ok: false, reason: 'mismatch' }; }
        catch { this.uncertain = true; failure = { ok: false, reason: 'unavailable' }; }
        this.clear('invalidated');
        return false;
      } catch (error) {
        if (this.isUncertain(error)) this.uncertain = true;
        if (generation === this.generation) this.clear('invalidated');
        if (error instanceof HttpErrorResponse) {
          const body: unknown = error.error;
          if (role === 'Supplier' && error.status === 403 && body && typeof body === 'object' && 'message' in body) {
            const data = body as { message?: unknown; rejectionReason?: unknown };
            if (data.message === 'Supplier account is pending approval.') failure = { ok: false, reason: 'pending' };
            else if (data.message === 'Supplier account has been rejected.' && typeof data.rejectionReason === 'string' && data.rejectionReason.trim()) failure = { ok: false, reason: 'rejected', rejectionReason: data.rejectionReason.slice(0, 1000) };
            else failure = { ok: false, reason: 'forbidden' };
          } else if (error.status === 401) failure = { ok: false, reason: 'credentials' };
          else if (error.status === 403) failure = { ok: false, reason: 'forbidden' };
          else if (error.status === 429) failure = { ok: false, reason: 'rate-limit' };
        }
        return false;
      }
    }, true);
    if (!success && failure.reason === 'unavailable' && this.uncertain) failure = { ok: false, reason: 'session-uncertain' };
    return success ? { ok: true } : failure;
  }
  async loginWithGoogle(): Promise<LoginResult> {
    if (this.googleInFlight) return { ok: false, reason: 'unavailable' };
    this.googleInFlight = true;
    try {
    this.crossTabInvalidated = false;
    let failure: LoginResult = { ok: false, reason: 'unavailable' };
    const generation = ++this.generation;
    this.logoutNotice.set('none');
    this.clear('unauthenticated'); this.announce();
    const success = await this.serialized(async () => {
      if (generation !== this.generation || this.uncertain) return false;
      try {
        await firstValueFrom(this.api.logout());
        if (generation !== this.generation) return false;
        const challenge = await firstValueFrom(this.api.googleChallenge());
        if (generation !== this.generation || this.crossTabInvalidated) return false;
        if (!challenge || typeof challenge.nonce !== 'string' || challenge.nonce.length !== 43) {
          failure = { ok: false, reason: 'unavailable' };
          return false;
        }
        const credential = await this.googleIdentity.signIn(challenge.nonce);
        if (generation !== this.generation) return false;
        const response = await firstValueFrom(this.api.googleSignIn(credential));
        if (generation !== this.generation) { await this.clearStaleCookie(); return false; }
        if (!this.accept(response, 'Buyer')) {
          try { await firstValueFrom(this.api.logout()); failure = { ok: false, reason: 'mismatch' }; }
          catch { this.uncertain = true; }
          this.clear('invalidated');
          return false;
        }
        const afterSignIn = this.googleAfterSignIn;
        this.googleAfterSignIn = undefined;
        try { afterSignIn?.(); } catch { /* A post-login UI action must not undo authentication. */ }
        return true;
      } catch (error) {
        if (error instanceof GoogleIdentityCancelledError) {
          failure = { ok: false, reason: 'cancelled' };
          return false;
        }
        if (this.isUncertain(error)) this.uncertain = true;
        if (generation === this.generation) this.clear('invalidated');
        if (error instanceof HttpErrorResponse) {
          if (error.status === 401) failure = { ok: false, reason: 'credentials' };
          else if (error.status === 403) failure = { ok: false, reason: 'forbidden' };
          else if (error.status === 429) failure = { ok: false, reason: 'rate-limit' };
        }
        return false;
      }
    });
    return success ? { ok: true } : failure;
    } finally {
      this.googleInFlight = false;
    }
  }
  login(role: SessionRole, request: LoginRequest): Promise<boolean> { return this.loginDetailed(role, request).then(result => result.ok); }
  loginAdminSession(request: LoginRequest) { return this.login('Admin', request); }
  loginBuyerSession(request: LoginRequest) { return this.login('Buyer', request); }
  loginSupplierSession(request: LoginRequest) { return this.login('Supplier', request); }
  logout(): Promise<boolean> {
    const generation = ++this.generation; this.clear('unauthenticated'); this.announce(); this.logoutNotice.set('pending');
    return this.serialized(async () => {
      if (this.uncertain) return false;
      try { await firstValueFrom(this.api.logout()); return true; }
      catch { this.uncertain = true; return false; }
    }).then(ok => { if (this.generation === generation) this.logoutNotice.set(ok ? 'sent' : 'uncertain'); return ok; });
  }
 openGoogleSignIn(afterSignIn?: () => void): void {
  this.googleAfterSignIn = afterSignIn;
  this.googleModalOpen.set(true);
}

closeGoogleSignIn(): void {
  this.googleAfterSignIn = undefined;
  this.googleModalOpen.set(false);
}
  signInBuyerWithGoogle(_email?: string, _name?: string): void { /* Unavailable until Google is configured. */ }
  signOutBuyer(): void { void this.logout(); }
  signOutSupplier(): void { void this.logout(); }
  signOutAdmin(): void { void this.logout(); }
  loginAdmin(_email: string, _password: string): { ok: boolean; message: string } {
    return { ok: false, message: 'Admin sign-in is temporarily unavailable.' };
  }
  loginSupplier(_email: string, _password: string, _suppliers?: SupplierUser[]): { ok: boolean; message: string; supplier?: SupplierUser } {
    return { ok: false, message: 'Supplier sign-in is temporarily unavailable.' };
  }
}
