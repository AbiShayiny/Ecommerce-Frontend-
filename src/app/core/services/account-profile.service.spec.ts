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

it('accepts an authoritative supplier refresh and ignores an older in-flight profile response', () => {
  const session = signal<SessionState>({status:'authenticated',role:'Supplier',userId:'one',expiresAt:Date.now()+10000}); const version = signal(1);
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:version}}]});
  const service=TestBed.inject(AccountProfileService), http=TestBed.inject(HttpTestingController), urls=TestBed.inject(ApiUrl); TestBed.tick(); const old=http.expectOne(urls.resolve('supplier/profile'));
  service.acceptSupplierProfile(1,{businessName:'Business',ownerContactName:'Owner',businessOfficialMail:'new@example.invalid'}); expect(service.profile()?.email).toBe('new@example.invalid'); old.flush({businessName:'Old',ownerContactName:'Old owner',businessOfficialMail:'old@example.invalid'}); expect(service.profile()?.name).toBe('Business');
  version.set(2); session.set({status:'unauthenticated'}); expect(service.profile()).toBeNull(); service.acceptSupplierProfile(1,{businessName:'Old account'}); expect(service.profile()).toBeNull(); TestBed.tick(); http.verify();
});

it('updates the Buyer account summary from a current authoritative profile and ignores older responses', () => {
  const session=signal<SessionState>({status:'authenticated',role:'Buyer',userId:'one',expiresAt:Date.now()+10000}); const version=signal(1);
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:version}}]}); const service=TestBed.inject(AccountProfileService),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl); TestBed.tick(); const old=http.expectOne(urls.resolve('buyer/profile'));
  service.invalidateBuyer(1); expect(service.profile()).toBeNull(); service.acceptBuyerProfile(1,{fullName:'Updated Buyer',email:'account@example.invalid'}); old.flush({fullName:'Old Buyer',email:'old@example.invalid'}); expect(service.profile()?.name).toBe('Updated Buyer'); expect(service.profile()?.email).toBe('account@example.invalid'); version.set(2); session.set({status:'unauthenticated'}); service.acceptBuyerProfile(1,{fullName:'Stale'}); expect(service.profile()).toBeNull(); TestBed.tick(); http.verify();
});
