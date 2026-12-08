import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../api/api-url';
import { AuthService, SessionState } from './auth.service';
import { AccountProfileService } from './account-profile.service';

describe('account profile', () => {
  it('loads backend identity and removes it on account change', () => {
    const session = signal<SessionState>({ status: 'authenticated', role: 'Buyer', userId: 'one', expiresAt: Date.now() + 10000 });
    let version = 1;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => version } }] });
    const service = TestBed.inject(AccountProfileService), backend = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    TestBed.tick();
    backend.expectOne(urls.resolve('buyer/profile')).flush({ fullName: 'Real Buyer', email: 'buyer@example.invalid' });
    expect(service.profile()?.name).toBe('Real Buyer');
    version++; session.set({ status: 'unauthenticated' });
    expect(service.profile()).toBeNull();
    TestBed.tick();
    backend.verify();
  });
  it('cancels old profile requests and reports a new profile failure safely', () => {
    const session = signal<SessionState>({ status: 'authenticated', role: 'Buyer', userId: 'one', expiresAt: Date.now() + 10000 });
    let version = 1;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => version } }] });
    const service = TestBed.inject(AccountProfileService), backend = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    TestBed.tick(); const old = backend.expectOne(urls.resolve('buyer/profile'));
    version++; session.set({ status: 'authenticated', role: 'Supplier', userId: 'two', expiresAt: Date.now() + 10000 });
    expect(service.profile()).toBeNull(); TestBed.tick(); expect(old.cancelled).toBe(true);
    backend.expectOne(urls.resolve('supplier/profile')).flush({}, { status: 503, statusText: 'Unavailable' });
    expect(service.profile()).toBeNull(); expect(service.status()).toBe('unavailable');
    backend.verify();
  });
});
