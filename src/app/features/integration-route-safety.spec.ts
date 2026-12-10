import { describe, expect, it } from 'vitest';
import { ADMIN_ROUTES } from './admin/admin.routes';
import { AdminUnavailableComponent } from './admin/admin-unavailable';
import { SUPPLIER_ROUTES } from './supplier/supplier.routes';
import { SupplierProductsComponent } from './supplier/pages/products/products';

describe('business route safety', () => {
  it('uses the authoritative product list for supplier inventory', () => {
    const shell = SUPPLIER_ROUTES.find(route => route.children);
    expect(shell?.children?.find(route => route.path === 'inventory')?.component)
      .toBe(SupplierProductsComponent);
  });

  it('does not expose simulated reports, review moderation or promotions', () => {
    const children = ADMIN_ROUTES.find(route => route.children)?.children;
    for (const path of ['reports', 'reviews', 'sponsored-products']) {
      expect(children?.find(route => route.path === path)?.component).toBe(AdminUnavailableComponent);
    }
  });
});
