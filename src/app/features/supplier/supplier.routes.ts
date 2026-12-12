import { Routes } from '@angular/router';
import { NotificationInboxComponent } from '../../shared/components/notifications/notification-inbox';
import { approvedSupplierGuard } from '../../core/guards/auth.guards';
import { SupplierShellComponent } from './supplier-shell';
import { SupplierDashboardComponent } from './pages/dashboard/dashboard';
import { SupplierUnavailableComponent } from './supplier-unavailable';
import { SupplierLoginComponent } from './pages/login/login';
import { SupplierOrderDetailComponent } from './pages/order-detail/order-detail';
import { SupplierOrdersComponent } from './pages/orders/orders';
import { PendingApprovalComponent } from './pages/pending-approval/pending-approval';
import { SupplierProductEditComponent } from './pages/product-edit/product-edit';
import { SupplierProductCreateComponent } from './pages/product-create/product-create';
import { SupplierProductDetailComponent } from './pages/product-detail/product-detail';
import { SupplierProductsComponent } from './pages/products/products';
import { SupplierProfileComponent } from './pages/profile/profile';
import { SupplierBiddingComponent } from './pages/bidding/supplier-bidding';
import { SupplierRegisterComponent } from './pages/register/register';
import { SupplierPromotionsApiComponent } from './pages/promote-product/supplier-promotions-api';

export const SUPPLIER_ROUTES: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: SupplierLoginComponent, title: 'Supplier Login Ã¢â‚¬â€ BIDLIFY' },
  { path: 'reapply', component: SupplierRegisterComponent, title: 'Supplier Reapplication' },
  { path: 'register', component: SupplierRegisterComponent, title: 'Supplier Registration Ã¢â‚¬â€ BIDLIFY' },
  { path: 'pending-approval', component: PendingApprovalComponent, title: 'Pending Approval Ã¢â‚¬â€ BIDLIFY' },
  {
    path: '',
    component: SupplierShellComponent,
    canActivate: [approvedSupplierGuard],
    canActivateChild: [approvedSupplierGuard],
    children: [
      { path: 'notifications', component: NotificationInboxComponent, title: 'Notifications' },
      { path: 'dashboard', component: SupplierDashboardComponent, title: 'Supplier Dashboard Ã¢â‚¬â€ BIDLIFY' },
      { path: 'profile', component: SupplierProfileComponent, title: 'Supplier Profile Ã¢â‚¬â€ BIDLIFY' },
      { path: 'products', component: SupplierProductsComponent, title: 'My Products Ã¢â‚¬â€ BIDLIFY' },
      { path: 'products/new', component: SupplierProductCreateComponent, title: 'Add Product Ã¢â‚¬â€ BIDLIFY' },
      { path: 'products/:id', component: SupplierProductDetailComponent, title: 'Product Details' },
      { path: 'products/:id/edit', component: SupplierProductEditComponent, title: 'Edit Product Ã¢â‚¬â€ BIDLIFY' },
      { path: 'inventory', component: SupplierProductsComponent, title: 'Inventory Management Ã¢â‚¬â€ BIDLIFY' },
      { path: 'orders', component: SupplierOrdersComponent, title: 'Supplier Orders Ã¢â‚¬â€ BIDLIFY' },
      { path: 'orders/:id', component: SupplierOrderDetailComponent, title: 'Order Details Ã¢â‚¬â€ BIDLIFY' },
      { path: 'bidding', component: SupplierBiddingComponent, title: 'Reverse Bidding' },
      { path: 'promotions', component: SupplierPromotionsApiComponent, title: 'Promote My Product — BIDLIFY' },
      { path: 'payments', component: SupplierUnavailableComponent, title: 'Payment & Settlement Ã¢â‚¬â€ BIDLIFY' },
    ],
  },
];
