import { describe, expect, it } from 'vitest';
import { routes } from '../app.routes';
import { buyerAuthGuard, approvedSupplierGuard, adminAuthGuard } from '../core/guards/auth.guards';
import { BuyerLayoutComponent } from '../shared/layouts/buyer-layout/buyer-layout';
import { BUYER_ROUTES } from './buyer/buyer.routes';
import { BiddingSettingsComponent } from './buyer/pages/bidding-settings/bidding-settings';
import { SUPPLIER_ROUTES } from './supplier/supplier.routes';
import { SupplierShellComponent } from './supplier/supplier-shell';
import { SupplierBiddingComponent } from './supplier/pages/bidding/supplier-bidding';
import { ADMIN_ROUTES } from './admin/admin.routes';
import { AdminShellComponent } from './admin/admin-shell';
import { AdminBiddingComponent } from './admin/pages/bidding/admin-bidding';

describe('bidding routes', () => {
  it('places buyer bidding in the buyer layout behind the buyer guard', () => {
    expect(routes.find(route => route.component === BuyerLayoutComponent)?.loadChildren).toBeDefined();
    const route = BUYER_ROUTES.find(item => item.path === 'bidding');
    expect(route?.component).toBe(BiddingSettingsComponent);
    expect(route?.canActivate).toContain(buyerAuthGuard);
  });

  it('places supplier bidding in the guarded supplier shell', () => {
    const shell = SUPPLIER_ROUTES.find(route => route.component === SupplierShellComponent);
    expect(shell?.canActivate).toContain(approvedSupplierGuard);
    expect(shell?.canActivateChild).toContain(approvedSupplierGuard);
    expect(shell?.children?.find(route => route.path === 'bidding')?.component).toBe(SupplierBiddingComponent);
  });

  it('places admin bidding in the guarded admin shell', () => {
    const shell = ADMIN_ROUTES.find(route => route.component === AdminShellComponent);
    expect(shell?.canActivate).toContain(adminAuthGuard);
    expect(shell?.canActivateChild).toContain(adminAuthGuard);
    expect(shell?.children?.find(route => route.path === 'bidding')?.component).toBe(AdminBiddingComponent);
  });
});
