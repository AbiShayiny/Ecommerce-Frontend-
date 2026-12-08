import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, SessionRole } from '../services/auth.service';

export function safeReturnUrl(url: string): string | null {
  return url.startsWith('/') && !url.startsWith('//') && !url.includes('\\') && !/[\x00-\x1f]/.test(url) ? url : null;
}
function guard(role: SessionRole, redirect: string): CanActivateFn {
  return async (_route, routeState) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.initialize();
    if (auth.session().status === 'authenticated' && (auth.session() as { expiresAt: number }).expiresAt <= Date.now()) await auth.refresh();
    const session = auth.session();
    if (session.status === 'authenticated' && session.role === role && session.expiresAt > Date.now()) return true;
    const returnUrl = safeReturnUrl(routeState.url);
    return router.createUrlTree([redirect], returnUrl ? { queryParams: { returnUrl } } : undefined);
  };
}
export const buyerAuthGuard = guard('Buyer', '/');
export const approvedSupplierGuard = guard('Supplier', '/supplier/login');
export const adminAuthGuard = guard('Admin', '/admin/login');
