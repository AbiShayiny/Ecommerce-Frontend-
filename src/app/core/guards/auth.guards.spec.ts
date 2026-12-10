import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet, UrlTree } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ADMIN_ROUTES } from '../../features/admin/admin.routes';
import { SUPPLIER_ROUTES } from '../../features/supplier/supplier.routes';
import { AuthService, COOKIE_OPERATION_MARKER, SessionState } from '../services/auth.service';
import { AuthenticationApi } from '../api/authentication-api';
import { adminAuthGuard, approvedSupplierGuard, buyerAuthGuard, safeReturnUrl } from './auth.guards';

const session = { userId: 'a23c7ab3-7f95-47a5-8138-a7547e730430', role: 'Buyer', accessToken: 'synthetic', tokenType: 'Bearer', expiresIn: 900 };
Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, _options: unknown, callback: () => unknown) => callback() } });

@Component({ standalone: true, imports: [RouterOutlet], template: '<router-outlet />' }) class Shell {}
@Component({ standalone: true, template: '<p>Page</p>' }) class Page {}

describe('real role guards', () => {
  it('waits for refresh and permits only the returned role', async () => {
    localStorage.removeItem(COOKIE_OPERATION_MARKER);
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthenticationApi, useValue: { refresh: () => of(session) } }] });
    const route = {} as never;
    const state = { url: '/orders' } as never;
    const buyer = await TestBed.runInInjectionContext(() => buyerAuthGuard(route, state));
    const admin = await TestBed.runInInjectionContext(() => adminAuthGuard(route, state));
    const supplier = await TestBed.runInInjectionContext(() => approvedSupplierGuard(route, state));
    expect(buyer).toBe(true);
    expect(admin).toBeInstanceOf(UrlTree);
    expect(supplier).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(admin as UrlTree)).toContain('/admin/login');
  });
  it('rejects unsafe return URLs', () => {
    expect(safeReturnUrl('/orders?tab=1')).toBe('/orders?tab=1');
    expect(safeReturnUrl('//evil.example')).toBeNull();
    expect(safeReturnUrl('/\\evil.example')).toBeNull();
    expect(safeReturnUrl('https://evil.example')).toBeNull();
  });
  it('rechecks child navigation when the session is invalidated', async () => {
    expect(ADMIN_ROUTES.find(route => route.children)?.canActivateChild).toContain(adminAuthGuard);
    expect(SUPPLIER_ROUTES.find(route => route.children)?.canActivateChild).toContain(approvedSupplierGuard);
    const state = signal<SessionState>({ status: 'authenticated', userId: 'test', role: 'Admin', expiresAt: Date.now() + 60000 });
    const auth = { initialize: () => Promise.resolve(), session: state, refresh: () => Promise.resolve(false) };
    TestBed.configureTestingModule({ imports: [Shell], providers: [provideRouter([
      { path: 'admin/login', component: Page },
      { path: 'admin', component: Shell, canActivate: [adminAuthGuard], canActivateChild: [adminAuthGuard], children: [{ path: 'one', component: Page }, { path: 'two', component: Page }] },
    ]), { provide: AuthService, useValue: auth }] });
    const fixture = TestBed.createComponent(Shell), router = TestBed.inject(Router); fixture.detectChanges();
    await router.navigateByUrl('/admin/one'); expect(router.url).toBe('/admin/one');
    state.set({ status: 'invalidated' }); await router.navigateByUrl('/admin/two');
    expect(router.url).toContain('/admin/login');
  });

});
