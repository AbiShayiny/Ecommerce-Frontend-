import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AdminUsersApi } from '../../../../core/api/admin-users-api';
import { AdminSuppliersApi } from '../../../../core/api/admin-suppliers-api';
import { AdminProductsApi } from '../../../../core/api/admin-products-api';
import { AuthService } from '../../../../core/services/auth.service';
type Metric = { label: string; value: number | null; status: 'loading' | 'ready' | 'error'; link: string };
@Component({ selector: 'app-admin-dashboard', standalone: true, imports: [RouterLink], templateUrl: './dashboard.html', styleUrl: './dashboard.scss' })
export class AdminDashboardComponent {
  private readonly users = inject(AdminUsersApi); private readonly suppliers = inject(AdminSuppliersApi); private readonly products = inject(AdminProductsApi); private readonly auth = inject(AuthService); private readonly destroy = inject(DestroyRef); private request = 0;
  protected readonly metrics = signal<Metric[]>([]);
  constructor() { effect(() => { const session = this.auth.session(); this.request++; this.metrics.set([]); if (session.status === 'authenticated' && session.role === 'Admin') untracked(() => this.load()); }); this.destroy.onDestroy(() => this.request++); }
  protected load(): void {
    if (!this.auth.isAdminSignedIn()) return;
    const request = ++this.request, session = this.auth.sessionVersion();
    this.metrics.set([{ label: 'Buyer accounts', value: null, status: 'loading', link: '/admin/users' }, { label: 'Supplier profiles', value: null, status: 'loading', link: '/admin/suppliers' }, { label: 'Pending supplier applications', value: null, status: 'loading', link: '/admin/suppliers' }, { label: 'Pending product images', value: null, status: 'loading', link: '/admin/products' }]);
    const supplierQuery = { page: 1, pageSize: 1, businessName: '', accountEmail: '', approvalStatus: '', isActive: '' };
    const requests: Observable<{ totalCount: number }>[] = [this.users.list({ search: '', role: 'Buyer', isActive: '', page: 1, pageSize: 1 }), this.suppliers.list(supplierQuery), this.suppliers.list({ ...supplierQuery, approvalStatus: '1' }), this.products.pending(1, 1)];
    requests.forEach((source, index) => source.pipe(takeUntilDestroyed(this.destroy)).subscribe({ next: result => { if (!this.valid(request, session)) return; const count = result?.totalCount; this.metrics.update(values => values.map((value, i) => i === index ? { ...value, value: Number.isSafeInteger(count) && count >= 0 ? count : null, status: Number.isSafeInteger(count) && count >= 0 ? 'ready' : 'error' } : value)); }, error: () => { if (this.valid(request, session)) this.metrics.update(values => values.map((value, i) => i === index ? { ...value, status: 'error' } : value)); } }));
  }
  private valid(request: number, session: number): boolean { return !this.destroy.destroyed && request === this.request && session === this.auth.sessionVersion() && this.auth.isAdminSignedIn(); }
}
