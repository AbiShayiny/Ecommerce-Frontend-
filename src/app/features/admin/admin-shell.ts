import { Component, computed, effect, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AccountProfileService } from '../../core/services/account-profile.service';
import { AuthService } from '../../core/services/auth.service';
import { PortalLayoutComponent, PortalNavItem } from '../../shared/layouts/portal-layout/portal-layout';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [PortalLayoutComponent, RouterOutlet],
  styles: [':host { --bidlify-navy: #242424; --bidlify-navy-dark: #1a1a1a; }'],
  template: `
    @if (auth.isAdminSignedIn()) { <app-portal-layout
      portalTitle="Admin Portal"
      [userName]="profile.profile()?.name || (profile.status() === 'loading' ? 'Loading account...' : 'Account details unavailable')"
      [userSubtitle]="profile.profile()?.email || ''"
      [navItems]="navItems()"
      (signOut)="onSignOut()"
    ><router-outlet /></app-portal-layout> }
  `,
})
export class AdminShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly profile = inject(AccountProfileService);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      if (!this.auth.isAdminSignedIn()) void this.router.navigate(['/admin/login']);
    });
  }

  protected readonly navItems = computed<PortalNavItem[]>(() => {
    return [
      { label: 'Dashboard', route: '/admin/dashboard' },
      { label: 'My Profile', route: '/admin/profile' },
      { label: 'Supplier Approvals', route: '/admin/suppliers' },
      { label: 'User Management', route: '/admin/users' },
      { label: 'Product Approvals', route: '/admin/products' },
      { label: 'Product Moderation Discovery', route: '/admin/products/discovery' },
      { label: 'Image Moderation Discovery', route: '/admin/products/images' },
      { label: 'Image Moderation Discovery', route: '/admin/products/images' },
      { label: 'Sponsored Products', route: '/admin/sponsored-products' },
      { label: 'Categories', route: '/admin/categories' },
      { label: 'Orders', route: '/admin/orders' },
      { label: 'Reverse Bidding', route: '/admin/bidding' },
      { label: 'Reviews Moderation', route: '/admin/reviews' },
      { label: 'Notifications', route: '/admin/notifications' },
      { label: 'Reports & Analytics', route: '/admin/reports' },
    ];
  });

  protected onSignOut(): void {
    this.auth.signOutAdmin();
    void this.router.navigate(['/admin/login']);
  }
}

