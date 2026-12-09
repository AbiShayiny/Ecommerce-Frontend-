import { Routes } from '@angular/router';
import { approvedSupplierGuard } from '../../core/guards/auth.guards';
import { SupplierShellComponent } from './supplier-shell';
import { SupplierAdvertisementDetailComponent } from './pages/advertisement-detail/advertisement-detail';
import { SupplierAdvertisementFormComponent } from './pages/advertisement-form/advertisement-form';
import { SupplierAdvertisementsComponent } from './pages/advertisements/advertisements';
import { SupplierBiddingRequestDetailComponent } from './pages/bidding-request-detail/bidding-request-detail';
import { SupplierBiddingRequestsComponent } from './pages/bidding-requests/bidding-requests';
import { SupplierDashboardComponent } from './pages/dashboard/dashboard';
import { SupplierInventoryComponent } from './pages/inventory/inventory';
import { SupplierLoginComponent } from './pages/login/login';
import { SupplierMyBidsComponent } from './pages/my-bids/my-bids';
import { SupplierOrderDetailComponent } from './pages/order-detail/order-detail';
import { SupplierOrdersComponent } from './pages/orders/orders';
import { SupplierPaymentsComponent } from './pages/payments/payments';
import { PendingApprovalComponent } from './pages/pending-approval/pending-approval';
import { ProductFormComponent } from './pages/product-form/product-form';
import { SupplierProductsComponent } from './pages/products/products';
import { SupplierProfileComponent } from './pages/profile/profile';
import { SupplierPromoteProductComponent } from './pages/promote-product/promote-product';
import { SupplierRegisterComponent } from './pages/register/register';

export const SUPPLIER_ROUTES: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: SupplierLoginComponent, title: 'Supplier Login — BIDLIFY' },
  { path: 'register', component: SupplierRegisterComponent, title: 'Supplier Registration — BIDLIFY' },
  { path: 'pending-approval', component: PendingApprovalComponent, title: 'Pending Approval — BIDLIFY' },
  {
    path: '',
    component: SupplierShellComponent,
    canActivate: [approvedSupplierGuard],
    children: [
      { path: 'dashboard', component: SupplierDashboardComponent, title: 'Supplier Dashboard — BIDLIFY' },
      { path: 'profile', component: SupplierProfileComponent, title: 'Supplier Profile — BIDLIFY' },
      { path: 'products', component: SupplierProductsComponent, title: 'My Products — BIDLIFY' },
      { path: 'products/new', component: ProductFormComponent, title: 'Add Product — BIDLIFY' },
      { path: 'products/:id/edit', component: ProductFormComponent, title: 'Edit Product — BIDLIFY' },
      { path: 'inventory', component: SupplierInventoryComponent, title: 'Inventory Management — BIDLIFY' },
      { path: 'orders', component: SupplierOrdersComponent, title: 'Supplier Orders — BIDLIFY' },
      { path: 'orders/:id', component: SupplierOrderDetailComponent, title: 'Order Details — BIDLIFY' },
      { path: 'payments', component: SupplierPaymentsComponent, title: 'Payment & Settlement — BIDLIFY' },
      { path: 'promotions', component: SupplierPromoteProductComponent, title: 'Promote My Product — BIDLIFY' },
      { path: 'bidding-requests', component: SupplierBiddingRequestsComponent, title: 'Buyer Bidding Requests — BIDLIFY' },
      { path: 'bidding-requests/:id', component: SupplierBiddingRequestDetailComponent, title: 'Live Bidding — BIDLIFY' },
      { path: 'my-bids', component: SupplierMyBidsComponent, title: 'My Bids — BIDLIFY' },
      { path: 'advertisements', component: SupplierAdvertisementsComponent, title: 'My Advertisements — BIDLIFY' },
      { path: 'advertisements/new', component: SupplierAdvertisementFormComponent, title: 'Create Advertisement — BIDLIFY' },
      { path: 'advertisements/:id', component: SupplierAdvertisementDetailComponent, title: 'Campaign Details — BIDLIFY' },
    ],
  },
];

