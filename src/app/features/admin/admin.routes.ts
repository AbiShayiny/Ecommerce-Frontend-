
import { Routes } from '@angular/router';
import { adminAuthGuard } from '../../core/guards/auth.guards';
import { AdminShellComponent } from './admin-shell';
import { AdminCategoriesComponent } from './pages/categories/categories';
import { AdminBiddingComponent } from './pages/bidding/admin-bidding';
import { AdminDashboardComponent } from './pages/dashboard/dashboard';
import { AdminLoginComponent } from './pages/login/login';
import { AdminNotificationInboxPage } from './pages/notifications-inbox';
import { AdminOrdersComponent } from './pages/orders/orders';
import { AdminProfileComponent } from './pages/profile/profile';
import { AdminProductsComponent } from './pages/products/products';
import { AdminReportsComponent } from './pages/reports/reports';
import { AdminReviewsComponent } from './pages/reviews/reviews';
import { AdminSettlementsComponent } from './pages/settlements/settlements';
import { AdminSuppliersComponent } from './pages/suppliers/suppliers';
import { AdminUsersComponent } from './pages/users/users';
import { AdminProductDiscoveryComponent } from './pages/product-discovery/admin-product-discovery';
import { AdminImageModerationDiscoveryComponent } from './pages/product-discovery/admin-image-moderation-discovery';
import { AdminSponsoredProductsApiComponent } from './pages/sponsored-products/admin-sponsored-products-api';

export const ADMIN_ROUTES: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'notifications',
    component: AdminNotificationInboxPage,
    canActivate: [adminAuthGuard],
    title: 'Notifications',
  },
  { path: 'login', component: AdminLoginComponent, title: 'Admin Login — BIDLIFY' },
  {
    path: '',
    component: AdminShellComponent,
    canActivate: [adminAuthGuard],
    canActivateChild: [adminAuthGuard],
    children: [
      { path: 'bidding', component: AdminBiddingComponent, title: 'Bidding Settings' },
      { path: 'profile', component: AdminProfileComponent, title: 'Admin Profile — BIDLIFY' },
      { path: 'dashboard', component: AdminDashboardComponent, title: 'Admin Dashboard — BIDLIFY' },
      { path: 'suppliers', component: AdminSuppliersComponent, title: 'Supplier Approvals — BIDLIFY' },
      { path: 'users', component: AdminUsersComponent, title: 'User Management — BIDLIFY' },
      { path: 'products', component: AdminProductsComponent, title: 'Product Management — BIDLIFY' },
      {
        path: 'products/discovery',
        component: AdminProductDiscoveryComponent,
        title: 'Product Moderation Discovery',
      },
      {
        path: 'products/images',
        component: AdminImageModerationDiscoveryComponent,
        title: 'Image Moderation Discovery',
      },
      {
        path: 'sponsored-products',
        component: AdminSponsoredProductsApiComponent,
        title: 'Sponsored Product Management — BIDLIFY',
      },
      { path: 'categories', component: AdminCategoriesComponent, title: 'Category Management — BIDLIFY' },
      { path: 'orders', component: AdminOrdersComponent, title: 'Order Management — BIDLIFY' },
      { path: 'reviews', component: AdminReviewsComponent, title: 'Reviews Moderation — BIDLIFY' },
      { path: 'settlements', component: AdminSettlementsComponent, title: 'Supplier Settlements — BIDLIFY' },
      { path: 'reports', component: AdminReportsComponent, title: 'Reports & Analytics — BIDLIFY' },
    ],
  },
];
