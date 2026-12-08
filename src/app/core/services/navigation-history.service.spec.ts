import { vi } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { NavigationHistoryService } from './navigation-history.service';

@Component({ standalone: true, template: '<p>Dummy</p>' })
class DummyComponent {}

describe('NavigationHistoryService', () => {
  let router: Router;
  let service: NavigationHistoryService;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: DummyComponent },
          { path: 'products', component: DummyComponent },
          { path: 'products/:id', component: DummyComponent },
          { path: 'supplier/login', component: DummyComponent },
          { path: 'supplier/dashboard', component: DummyComponent },
          { path: 'supplier/products', component: DummyComponent },
          { path: 'admin/login', component: DummyComponent },
          { path: 'admin/dashboard', component: DummyComponent },
          { path: 'admin/orders', component: DummyComponent },
        ]),
      ],
    });

    router = TestBed.inject(Router);
    service = TestBed.inject(NavigationHistoryService);
    auth = TestBed.inject(AuthService);
  });

  it('navigates Landing -> Shop (with query params) -> Product Details -> Back -> Back', async () => {
    await router.navigateByUrl('/');
    await router.navigateByUrl('/products?category=laptops&q=macbook');
    await router.navigateByUrl('/products/prod-1', { state: { fromSection: 'featured' } });

    expect(router.url).toBe('/products/prod-1');
    expect(service.canGoBack()).toBe(true);

    service.goBack();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/products?category=laptops&q=macbook');

    service.goBack();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/');
    expect(service.canGoBack()).toBe(false);
  });

  it('falls back to Landing Page (/) on direct Buyer URL access with no history', async () => {
    await router.navigateByUrl('/products/prod-1');
    expect(service.canGoBack()).toBe(false);

    service.goBack();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/');
  });

  it('falls back to Supplier Dashboard when approved supplier accesses inner supplier URL directly', async () => {
    vi.spyOn(auth, 'isApprovedSupplier').mockReturnValue(true);
    await router.navigateByUrl('/supplier/products');
    expect(service.canGoBack()).toBe(false);

    service.goBack();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/supplier/dashboard');
  });

  it('falls back to / when on Supplier Dashboard with no history or when unauthenticated', async () => {
    auth.signOutSupplier();
    await router.navigateByUrl('/supplier/login');
    service.goBack();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/');

    auth.loginSupplier('supplier@bidlify.lk', 'Supplier@2026');
    await router.navigateByUrl('/supplier/dashboard');
    // Reset history to simulate direct access to dashboard
    expect(service.getFallbackUrl('/supplier/dashboard')).toBe('/');
  });

  it('falls back to Admin Dashboard when signed-in admin accesses inner admin URL directly', async () => {
    vi.spyOn(auth, 'isAdminSignedIn').mockReturnValue(true);
    await router.navigateByUrl('/admin/orders');
    expect(service.canGoBack()).toBe(false);

    service.goBack();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/admin/dashboard');
  });

  it('falls back to / for unauthenticated admin routes', () => {
    auth.signOutAdmin();
    expect(service.getFallbackUrl('/admin/orders')).toBe('/');
    expect(service.getFallbackUrl('/admin/login')).toBe('/');
  });
});

