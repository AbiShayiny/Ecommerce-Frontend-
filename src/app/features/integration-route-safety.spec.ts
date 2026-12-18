import { describe, expect, it } from 'vitest';
import { ADMIN_ROUTES } from './admin/admin.routes';
import { AdminReportsComponent } from './admin/pages/reports/reports';
import { AdminReviewsComponent } from './admin/pages/reviews/reviews';
import { SUPPLIER_ROUTES } from './supplier/supplier.routes';
import { SupplierProductsComponent } from './supplier/pages/products/products';

describe('business route safety', () => {
  it('uses the authoritative product list for supplier inventory', () => {
    const shell = SUPPLIER_ROUTES.find(route => route.children);
    expect(shell?.children?.find(route => route.path === 'inventory')?.component)
      .toBe(SupplierProductsComponent);
  });

  it('routes reports and review moderation to backend-backed pages', () => {
    const children = ADMIN_ROUTES.find(route => route.children)?.children;
    expect(children?.find(route => route.path === 'reports')?.component).toBe(AdminReportsComponent);
    expect(children?.find(route => route.path === 'reviews')?.component).toBe(AdminReviewsComponent);
  });
});
