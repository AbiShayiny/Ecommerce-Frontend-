import { ViewportScroller } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render router-outlet', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
  });

  it('scrolls to top [0, 0] on every route NavigationEnd across Buyer, Supplier, and Admin routes', async () => {
    const viewportScroller = TestBed.inject(ViewportScroller);
    const scrollSpy = vi.spyOn(viewportScroller, 'scrollToPosition').mockImplementation(() => {});
    const router = TestBed.inject(Router);
    const auth = TestBed.inject(AuthService);

    TestBed.createComponent(App);

    await router.navigateByUrl('/');
    await router.navigateByUrl('/categories');
    await router.navigateByUrl('/categories/laptops');
    await router.navigateByUrl('/products/prod-01');

    auth.loginSupplier('supplier@bidlify.lk', 'Supplier@2026');
    await router.navigateByUrl('/supplier/dashboard');

    auth.loginAdmin('admin@bidlify.lk', 'Admin@2026');
    await router.navigateByUrl('/admin/dashboard');

    expect(scrollSpy).toHaveBeenCalledTimes(6);
    expect(scrollSpy).toHaveBeenCalledWith([0, 0]);
  });

  it('does not reset scroll position when scrolling within the same page without navigation', () => {
    const viewportScroller = TestBed.inject(ViewportScroller);
    const scrollSpy = vi.spyOn(viewportScroller, 'scrollToPosition').mockImplementation(() => {});

    TestBed.createComponent(App);
    window.dispatchEvent(new Event('scroll'));

    expect(scrollSpy).not.toHaveBeenCalled();
  });
  it('warns when server logout could not be confirmed', () => {
    const auth = TestBed.inject(AuthService);
    auth.logoutNotice.set('uncertain');
    const fixture = TestBed.createComponent(App); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Server sign-out could not be confirmed');
  });

});
