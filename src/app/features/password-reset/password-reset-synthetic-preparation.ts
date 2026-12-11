import { InjectionToken } from '@angular/core';
import type { PasswordResetRequest, PasswordResetConfirmation } from '../../core/api/authentication-api';
import { validPassword } from '../../core/services/registration-validation';
import { validResetEmail } from './reset-link';

export type SyntheticResetStatus = 'idle' | 'loading' | 'accepted-synthetic' | 'unavailable' | 'rejected' | 'stale' | 'busy';
export type SyntheticResetConfirmationStatus = 'loading' | 'completed-synthetic' | 'expired' | 'invalid' | 'rejected' | 'unavailable' | 'stale' | 'busy';
/** Fixture must validate token ownership, expiry, password policy and single use independently. */
export interface SyntheticConfirmationResponse {
  kind: 'synthetic'; outcome: 'completed' | 'expired' | 'invalid' | 'rejected'; expiresAtUtc: string;
}
export interface SyntheticResetPorts {
  contextVersion(): number;
  subscribeContextChanges(onChange: () => void): () => void;
  requestMock(request: PasswordResetRequest): Promise<unknown>;
  confirmMock?(request: PasswordResetConfirmation): Promise<unknown>;
  now?(): number;
}

const genericMessage = 'If an eligible account exists, password reset instructions will be sent.';

/** Only explicitly injected fixtures use this adapter; it never calls the production transport. */
export class SyntheticPasswordResetPreparation {
  private generation = 0;
  private inFlight = false;
  private disposed = false;
  private listener: (() => void) | null = null;
  private readonly unsubscribe: () => void;
  private statusValue: SyntheticResetStatus = 'idle';
  private confirmationValue: SyntheticResetConfirmationStatus | null = null;
  private readonly consumedTokens = new Set<string>();

  constructor(private readonly ports: SyntheticResetPorts) {
    this.unsubscribe = ports.subscribeContextChanges(() => {
      this.generation++; this.statusValue = 'idle'; this.confirmationValue = null; this.listener?.();
    });
  }
  get status(): SyntheticResetStatus { return this.statusValue; }
  get confirmationStatus(): SyntheticResetConfirmationStatus | null { return this.confirmationValue; }
  onInvalidated(listener: () => void): void { this.listener = listener; }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.generation++; this.listener = null; this.statusValue = 'idle'; this.confirmationValue = null; this.consumedTokens.clear(); this.unsubscribe();
  }
  async request(input: string): Promise<SyntheticResetStatus> {
    if (this.disposed) return 'stale';
    if (this.inFlight) return 'busy';
    const email = input.trim();
    if (!validResetEmail(email) || !email.toLowerCase().endsWith('@integration.test')) {
      this.statusValue = 'rejected'; return 'rejected';
    }
    let version: number;
    try { version = this.ports.contextVersion(); if (!Number.isSafeInteger(version)) throw new Error(); }
    catch { this.statusValue = 'unavailable'; return 'unavailable'; }
    const generation = this.generation;
    const current = () => {
      try { return !this.disposed && generation === this.generation && version === this.ports.contextVersion(); }
      catch { return false; }
    };
    this.inFlight = true; this.statusValue = 'loading';
    try {
      const response = await this.ports.requestMock({ email });
      if (!current()) { if (!this.disposed && generation === this.generation) this.statusValue = 'idle'; return 'stale'; }
      if (!response || typeof response !== 'object' || Object.keys(response).length !== 1 ||
          (response as {message?: unknown}).message !== genericMessage) {
        this.statusValue = 'rejected'; return 'rejected';
      }
      this.statusValue = 'accepted-synthetic'; return 'accepted-synthetic';
    } catch (error) {
      if (!current()) { if (!this.disposed && generation === this.generation) this.statusValue = 'idle'; return 'stale'; }
      const status = typeof error === 'object' && error !== null && 'status' in error ? (error as {status: unknown}).status : null;
      this.statusValue = status === 400 || status === 429 ? 'rejected' : 'unavailable';
      return this.statusValue;
    } finally { this.inFlight = false; }
  }

  async confirm(input: PasswordResetConfirmation): Promise<SyntheticResetConfirmationStatus> {
    if (this.disposed) return 'stale';
    if (this.inFlight) return 'busy';
    const email = input.email.trim();
    if (!validResetEmail(email) || !email.toLowerCase().endsWith('@integration.test') ||
        !/^synthetic-reset-[A-Za-z0-9_-]{16,200}$/.test(input.token)) {
      this.confirmationValue = 'invalid'; return 'invalid';
    }
    if (!validPassword(input.newPassword) || !input.newPassword.trim() || input.newPassword !== input.confirmPassword) {
      this.confirmationValue = 'rejected'; return 'rejected';
    }
    let version: number;
    try {
      version = this.ports.contextVersion();
      if (!Number.isSafeInteger(version) || !this.ports.confirmMock || !this.ports.now || !globalThis.crypto?.subtle) throw new Error();
    } catch { this.confirmationValue = 'unavailable'; return 'unavailable'; }
    const generation = this.generation;
    const current = () => {
      try { return !this.disposed && generation === this.generation && version === this.ports.contextVersion(); }
      catch { return false; }
    };
    this.inFlight = true; this.confirmationValue = 'loading';
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.token));
      if (!current()) { if (!this.disposed && generation === this.generation) this.confirmationValue = null; return 'stale'; }
      const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      if (this.consumedTokens.has(key)) { this.confirmationValue = 'invalid'; return 'invalid'; }
      // Once dispatched, uncertainty or rejection never triggers an automatic retry.
      this.consumedTokens.add(key);
      const response = await this.ports.confirmMock!({ ...input, email });
      if (!current()) { if (!this.disposed && generation === this.generation) this.confirmationValue = null; return 'stale'; }
      if (!response || typeof response !== 'object' || Object.keys(response).some(k => !['kind', 'outcome', 'expiresAtUtc'].includes(k))) {
        this.confirmationValue = 'rejected'; return 'rejected';
      }
      const value = response as Partial<SyntheticConfirmationResponse>;
      const expiry = typeof value.expiresAtUtc === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value.expiresAtUtc) ? Date.parse(value.expiresAtUtc) : NaN;
      const now = this.ports.now!();
      if (value.kind !== 'synthetic' || !Number.isFinite(expiry) || !Number.isFinite(now) ||
          !['completed', 'expired', 'invalid', 'rejected'].includes(value.outcome ?? '')) {
        this.confirmationValue = 'rejected'; return 'rejected';
      }
      if (value.outcome === 'expired' || expiry <= now) { this.confirmationValue = 'expired'; return 'expired'; }
      if (value.outcome === 'invalid' || value.outcome === 'rejected') { this.confirmationValue = value.outcome; return value.outcome; }
      this.confirmationValue = 'completed-synthetic'; return 'completed-synthetic';
    } catch (error) {
      if (!current()) { if (!this.disposed && generation === this.generation) this.confirmationValue = null; return 'stale'; }
      const status = typeof error === 'object' && error !== null && 'status' in error ? (error as {status: unknown}).status : null;
      this.confirmationValue = status === 400 ? 'invalid' : status === 429 ? 'rejected' : 'unavailable';
      return this.confirmationValue;
    } finally { this.inFlight = false; }
  }
}

/** Supply a per-component synthetic instance only from an isolated fixture. */
export const SYNTHETIC_PASSWORD_RESET = new InjectionToken<SyntheticPasswordResetPreparation>('synthetic password reset');
