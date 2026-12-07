import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { SupplierShellComponent } from './supplier-shell';

@Component({ standalone: true, imports: [RouterOutlet], template: '<router-outlet />' })
class TestHostComponent {}

@Component({ standalone: true, template: '<p>Dummy Route</p>' })
class DummyRouteComponent {}

describe('SupplierShellComponent', () => {
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplierShellComponent],
      providers: [
        provideRouter([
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

