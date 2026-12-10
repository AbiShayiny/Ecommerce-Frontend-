import { Component, computed, effect, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AccountProfileService } from '../../core/services/account-profile.service';
import { AuthService } from '../../core/services/auth.service';
import { PortalLayoutComponent, PortalNavItem } from '../../shared/layouts/portal-layout/portal-layout';

@Component({
  selector: 'app-supplier-shell',
  standalone: true,
  imports: [PortalLayoutComponent, RouterOutlet],
  template: `
    @if (auth.isApprovedSupplier()) { <app-portal-layout
      portalTitle="Supplier Portal"
      [userName]="profile.profile()?.name || (profile.status() === 'loading' ? 'Loading account...' : 'Account details unavailable')"
      [userSubtitle]="profile.profile()?.subtitle || ''"
      [navItems]="navItems()"
      (signOut)="onSignOut()"
    ><router-outlet /></app-portal-layout> }
  `,
})
export class SupplierShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly profile = inject(AccountProfileService);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      if (!this.auth.isApprovedSupplier()) void this.router.navigate(['/supplier/login']);
    });
  }

  protected readonly navItems = computed<PortalNavItem[]>(() => {
    return [
      { label: 'Notifications', route: '/supplier/notifications' },
      { label: 'Dashboard', route: '/supplier/dashboard' },
      { label: 'My Products', route: '/supplier/products', exact: true },
      { label: 'Add Product', route: '/supplier/products/new', exact: true },
      { label: 'Promote My Product', route: '/supplier/promotions' },
      { label: 'Inventory / Stock', route: '/supplier/inventory' },
      { label: 'Orders', route: '/supplier/orders' },
      { label: 'Reverse Bidding', route: '/supplier/bidding' },
      { label: 'Payment & Settlement', route: '/supplier/payments' },
      { label: 'Supplier Profile', route: '/supplier/profile' },
    ];
  });

  protected onSignOut(): void {
    this.auth.signOutSupplier();
    void this.router.navigate(['/supplier/login']);
  }
}
