import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { AuthService, SessionState } from '../../core/services/auth.service';
import { AccountProfileService } from '../../core/services/account-profile.service';

@Component({ standalone: true, imports: [RouterOutlet], template: '<router-outlet />' })
class Root {}

function setup(role: 'Admin' | 'Buyer' | 'Supplier' | 'anonymous' = 'Admin') {
  const state = signal<SessionState>(role === 'anonymous' ? { status: 'invalidated' } :
    { status: 'authenticated', role, userId: 'synthetic', expiresAt: Date.now() + 60000 });
  const auth = { session: state, initialize: async () => {}, refresh: async () => false,
    sessionVersion: () => 1, isAdminSignedIn: () => state().status === 'authenticated' && (state() as { role: string }).role === 'Admin',
    signOutAdmin: () => state.set({ status: 'invalidated' }) };
  TestBed.configureTestingModule({ imports: [Root], providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting(),
    { provide: AuthService, useValue: auth }, { provide: AccountProfileService, useValue: { profile: () => null, status: () => 'ready' } }] });
  const fixture = TestBed.createComponent(Root), router = TestBed.inject(Router);
  fixture.detectChanges();
  return { fixture, router, state };
}

describe('Admin routing with the real shell', () => {
  it('renders direct and successive child routes within one portal layout', async () => {
    const { fixture, router } = setup();
    for (const [path, selector] of [['dashboard', 'app-admin-dashboard'], ['users', 'app-admin-users'],
      ['suppliers', 'app-admin-suppliers'], ['categories', 'app-admin-categories'], ['products', 'app-admin-products'],
      ['profile', 'app-admin-profile'], ['orders', 'app-admin-orders']]) {
      await router.navigateByUrl('/admin/' + path); fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('app-portal-layout').length).toBe(1);
      expect(fixture.nativeElement.querySelector('app-admin-shell app-portal-layout ' + selector)).not.toBeNull();
    }
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/admin/orders')).flush({items:[],page:1,pageSize:25,totalCount:0}); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No orders found.');
    await router.navigateByUrl('/admin/notifications'); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-portal-layout app-notification-inbox')).not.toBeNull();
  });

  it('keeps the default redirect to Admin login', async () => {
    const { fixture, router } = setup();
    await router.navigateByUrl('/admin'); fixture.detectChanges();
    expect(router.url).toBe('/admin/login');
    expect(fixture.nativeElement.querySelector('app-admin-login')).not.toBeNull();
  });

  it('shows supplier detail and document review inside the routed shell', async () => {
    const { fixture, router } = setup();
    const http = TestBed.inject(HttpTestingController);
    await router.navigateByUrl('/admin/suppliers'); fixture.detectChanges();
    const supplier = { id: 42, accountEmail: 'supplier@example.test', businessName: 'Example', ownerContactName: 'Owner', approvalStatus: 1, isActive: true, selectedCategories: [] };
    http.expectOne(r => r.url.endsWith('/admin/suppliers')).flush({ items: [supplier], page: 1, totalCount: 1 });
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('app-admin-suppliers .view-btn') as HTMLButtonElement).click();
    http.expectOne(r => r.url.endsWith('/admin/suppliers/42')).flush(supplier);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-admin-shell app-admin-suppliers app-supplier-document-preview')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Identity documents');
  });

  for (const role of ['Buyer', 'Supplier', 'anonymous'] as const) {
    it('rejects ' + role + ' from protected Admin pages', async () => {
      const { fixture, router } = setup(role);
      await router.navigateByUrl('/admin/orders'); fixture.detectChanges();
      expect(router.url).toContain('/admin/login');
      expect(fixture.nativeElement.querySelector('app-admin-orders')).toBeNull();
    });
  }

  it('removes the child and rejects navigation after session invalidation', async () => {
    const { fixture, router, state } = setup();
    await router.navigateByUrl('/admin/users'); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-admin-users')).not.toBeNull();
    state.set({ status: 'invalidated' }); fixture.detectChanges();
    await router.navigateByUrl('/admin/categories'); fixture.detectChanges();
    expect(router.url).toContain('/admin/login');
    expect(fixture.nativeElement.querySelector('app-admin-categories')).toBeNull();
  });
});
