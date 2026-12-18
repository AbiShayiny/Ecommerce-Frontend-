import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { SupplierShellComponent } from './supplier-shell';
import { AuthService } from '../../core/services/auth.service';
import { AccountProfileService } from '../../core/services/account-profile.service';

@Component({ standalone: true, imports: [RouterOutlet], template: '<router-outlet />' })
class TestHostComponent {}

@Component({ standalone: true, template: '<p>Dummy Route</p>' })
class DummyRouteComponent {}

describe('SupplierShellComponent', () => {
  let router: Router;
  let signedIn: ReturnType<typeof signal<boolean>>;

  beforeEach(async () => {
    signedIn = signal(true);
    await TestBed.configureTestingModule({
      imports: [SupplierShellComponent],
      providers: [
        { provide: AuthService, useValue: { isApprovedSupplier: signedIn, signOutSupplier: () => signedIn.set(false) } },
        { provide: AccountProfileService, useValue: { profile: () => null, status: () => 'unavailable' } },
        provideRouter([
          { path: 'supplier/login', component: DummyRouteComponent },
          {
            path: 'supplier',
            component: SupplierShellComponent,
            children: [
              { path: 'dashboard', component: DummyRouteComponent },
              { path: 'products', component: DummyRouteComponent },
              { path: 'products/new', component: DummyRouteComponent },
              { path: 'orders', component: DummyRouteComponent },
            ],
          },
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  it('hides protected content and redirects after session invalidation', async () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    await router.navigateByUrl('/supplier/products');
    fixture.detectChanges();
    await fixture.whenStable();
    signedIn.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/supplier/login');
    expect(fixture.nativeElement.querySelector('app-portal-layout')).toBeNull();
  });

  it('renders the routed Supplier page within the portal', async () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    await router.navigateByUrl('/supplier/orders');
    fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Dummy Route');
    expect(fixture.nativeElement.textContent).not.toContain('Reverse Bidding');
    expect(fixture.nativeElement.querySelector('a[href="/supplier/bidding"]')).toBeNull();
  });

  function getActiveLabels(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('.sidebar-nav a.nav-item.active')).map((el) =>
      (el.querySelector('span')?.textContent ?? '').trim(),
    );
  }

  it('highlights only My Products on /supplier/products and only Add Product after navigating to /supplier/products/new', async () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    await router.navigateByUrl('/supplier/products');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(getActiveLabels(root)).toEqual(['My Products']);

    await router.navigateByUrl('/supplier/products/new');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getActiveLabels(root)).toEqual(['Add Product']);
  });

  it('highlights only Add Product when opening /supplier/products/new directly', async () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    await router.navigateByUrl('/supplier/products/new');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(getActiveLabels(root)).toEqual(['Add Product']);
  });
});
