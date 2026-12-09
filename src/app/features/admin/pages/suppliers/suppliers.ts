import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminSuppliersApi, PendingSupplier, SupplierDetails, SupplierListItem, SupplierPage } from '../../../../core/api/admin-suppliers-api';
import { AuthService } from '../../../../core/services/auth.service';
import { SupplierDocumentPreviewComponent } from './supplier-document-preview';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

type Row = Pick<SupplierListItem, 'id' | 'businessName' | 'ownerContactName' | 'approvalStatus'> & { email: string };
@Component({ selector: 'app-admin-suppliers', standalone: true, imports: [FormsModule, StatusBadgeComponent, SupplierDocumentPreviewComponent], templateUrl: './suppliers.html', styleUrl: './suppliers.scss' })
export class AdminSuppliersComponent {
  private readonly api = inject(AdminSuppliersApi);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private listVersion = 0;
  private detailVersion = 0;
  private mutationVersion = 0; private effectVersion = -1; private listSession = -1; protected detailSession = -1; private confirmationVersion = -1;
  protected readonly mode = signal<'all' | 'pending'>('all');
  protected readonly businessName = signal('');
  protected readonly email = signal('');
  protected readonly status = signal('');
  protected readonly active = signal('');
  protected readonly page = signal(1);
  protected readonly result = signal<SupplierPage | null>(null);
  protected readonly rows = signal<Row[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly detail = signal<SupplierDetails | null>(null);
  protected readonly detailId = signal<number | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal('');
  protected readonly decision = signal<'approve' | 'reject' | null>(null);
  protected readonly reason = signal('');
  protected readonly saving = signal(false);
  protected readonly mutationError = signal('');
  protected readonly feedback = signal('');
  constructor() {
    effect(() => {
      const session = this.auth.session(); const version = this.auth.sessionVersion();
      if (session.status === 'authenticated' && session.role === 'Admin' && version === this.effectVersion) return;
      this.effectVersion = session.status === 'authenticated' && session.role === 'Admin' ? version : -1; this.listSession = this.detailSession = this.confirmationVersion = -1;
      this.listVersion++; this.detailVersion++; this.mutationVersion++;
      this.result.set(null); this.rows.set([]); this.detail.set(null); this.detailId.set(null); this.decision.set(null);
      this.error.set(''); this.detailError.set(''); this.mutationError.set(''); this.feedback.set('');
      this.loading.set(false); this.detailLoading.set(false); this.saving.set(false); this.reason.set('');
      if (session.status === 'authenticated' && session.role === 'Admin') untracked(() => this.load());
    });
    this.destroy.onDestroy(() => { this.listVersion++; this.detailVersion++; this.mutationVersion++; });
  }
  private valid(version: number): boolean { return !this.destroy.destroyed && this.auth.sessionVersion() === version && this.auth.isAdminSignedIn(); }
  protected statusName(status: number): string { return ({ 1: 'Pending', 2: 'Approved', 3: 'Rejected' } as Record<number, string>)[status] ?? 'Unknown'; }
  protected load(): void {
    if (!this.auth.isAdminSignedIn()) return;
    const request = ++this.listVersion, session = this.auth.sessionVersion(), mode = this.mode();
    this.loading.set(true); this.listSession = -1; this.error.set(''); this.result.set(null); this.rows.set([]);
    if (mode === 'pending') {
      this.api.pending().subscribe({ next: (items: PendingSupplier[]) => { if (request === this.listVersion && this.valid(session)) { this.listSession = session; this.rows.set(items.map(item => ({ id: item.id, businessName: item.businessName, ownerContactName: item.ownerContactName, approvalStatus: item.approvalStatus, email: item.email }))); this.loading.set(false); } }, error: err => this.listFailed(err, request, session) });
    } else {
      this.api.list({ page: this.page(), pageSize: 20, businessName: this.businessName(), accountEmail: this.email(), approvalStatus: this.status(), isActive: this.active() }).subscribe({ next: data => { if (request === this.listVersion && this.valid(session)) { this.listSession = session; this.result.set(data); this.rows.set(data.items.map(item => ({ ...item, email: item.accountEmail }))); this.loading.set(false); } }, error: err => this.listFailed(err, request, session) });
    }
  }
  private listFailed(error: unknown, request: number, session: number): void { if (request === this.listVersion && this.valid(session)) { this.loading.set(false); this.error.set(this.message(error)); } }
  protected filter(): void { this.page.set(1); this.detailVersion++; this.detail.set(null); this.detailId.set(null); this.detailLoading.set(false); this.detailError.set(''); this.decision.set(null); this.load(); }
  protected changeMode(mode: 'all' | 'pending'): void { this.mode.set(mode); this.filter(); }
  protected go(page: number): void { this.page.set(page); this.load(); }
  protected inspect(id: number): void {
    if (!this.auth.isAdminSignedIn() || this.listSession !== this.auth.sessionVersion() || !this.rows().some(row => row.id === id) || this.saving()) return;
    this.detailSession = this.confirmationVersion = -1; this.detailId.set(id); this.detail.set(null); this.detailError.set(''); this.detailLoading.set(true); this.decision.set(null);
    const request = ++this.detailVersion, session = this.auth.sessionVersion();
    this.api.detail(id).subscribe({ next: value => { if (request === this.detailVersion && this.valid(session)) { this.detailSession = session; this.detail.set(value); this.detailLoading.set(false); } }, error: err => { if (request === this.detailVersion && this.valid(session)) { this.detailLoading.set(false); this.detailError.set(this.message(err)); } } });
  }
  protected confirm(action: 'approve' | 'reject'): void {
    if (!this.auth.isAdminSignedIn() || this.detailSession !== this.auth.sessionVersion() || this.saving() || this.detail()?.approvalStatus !== 1) return;
    this.confirmationVersion = this.detailSession; this.decision.set(action); this.reason.set(''); this.mutationError.set(''); this.feedback.set('');
  }
  protected submit(): void {
    const detail = this.detail(), action = this.decision(), reason = this.reason().trim();
    if (!detail || detail.approvalStatus !== 1 || !action || this.detailSession !== this.auth.sessionVersion() || this.confirmationVersion !== this.auth.sessionVersion() || this.saving() || !this.auth.isAdminSignedIn()) return;
    if (action === 'reject' && (!reason || reason.length > 1000)) { this.mutationError.set('Enter a rejection reason of 1 to 1000 characters.'); return; }
    const request = ++this.mutationVersion, session = this.auth.sessionVersion();
    this.saving.set(true); this.mutationError.set('');
    const operation = action === 'approve' ? this.api.approve(detail.id) : this.api.reject(detail.id, reason);
    operation.subscribe({ next: () => { if (request === this.mutationVersion && this.valid(session)) { this.saving.set(false); this.decision.set(null); this.feedback.set(`Supplier ${action === 'approve' ? 'approved' : 'rejected'}.`); this.inspect(detail.id); this.load(); } }, error: err => { if (request === this.mutationVersion && this.valid(session)) { this.saving.set(false); this.mutationError.set(this.message(err)); } } });
  }
  private message(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) return 'Your session has expired. Please sign in again.';
      if (error.status === 403) return 'You are not authorized to manage suppliers.';
      if (error.status === 404) return 'Supplier no longer available. Refresh the list.';
      if (error.status === 400) return 'The request was rejected. Check the supplied values.';
      if (error.status === 409) return 'The supplier changed or required documents are not ready. Refresh and check before making a new decision.';
    }
    return 'Unable to complete the request. The outcome of a decision may be uncertain; refresh before trying again.';
  }
}

