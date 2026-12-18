import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SettlementDetails, SettlementSummary, SettlementsApi } from '../../../../core/api/settlements-api';

type SettlementAction = 'approve' | 'reject' | 'paid';
type PendingSettlementAction = SettlementDetails & { pendingAction?: SettlementAction };

@Component({ selector: 'app-admin-settlements', standalone: true, imports: [FormsModule, DatePipe, DecimalPipe], templateUrl: './settlements.html', styleUrl: './settlements.scss' })
export class AdminSettlementsComponent {
  private readonly api = inject(SettlementsApi);
  protected readonly settlements = signal<SettlementSummary[]>([]); protected readonly selected = signal<PendingSettlementAction | null>(null);
  protected readonly statusFilter = signal('all'); protected readonly supplierFilter = signal(''); protected readonly orderFilter = signal('');
  protected readonly loading = signal(true); protected readonly saving = signal<string | null>(null); protected readonly error = signal(''); protected readonly message = signal('');
  protected readonly page = signal(1); protected readonly totalPages = signal(1);
  constructor() { this.load(); }
  protected load(page = this.page()): void { this.page.set(page); this.loading.set(true); this.error.set(''); this.api.adminList({ page, pageSize: 25, ...(this.statusFilter() !== 'all' ? { status: this.statusFilter() } : {}), ...(this.supplierFilter().trim() ? { supplierId: this.supplierFilter().trim() } : {}), ...(this.orderFilter().trim() ? { orderId: this.orderFilter().trim() } : {}) }).subscribe({ next: result => { this.settlements.set(result.items); this.totalPages.set(result.totalPages || 1); this.loading.set(false); }, error: error => { this.loading.set(false); this.error.set(error instanceof HttpErrorResponse && error.status === 403 ? 'You are not authorized to view settlements.' : 'Settlements are unavailable.'); } }); }
  protected view(settlement: SettlementSummary): void { this.selected.set(null); this.error.set(''); this.api.adminGet(settlement.settlementId).subscribe({ next: value => this.selected.set(value), error: () => this.error.set('Settlement details are unavailable.') }); }
  protected prepare(settlement: SettlementSummary, action: SettlementAction): void { if (this.saving()) return; this.selected.set({ ...settlement, paymentMethod: '', paymentStatus: '', paymentConfirmedAtUtc: null, pendingAction: action }); this.message.set(`Confirm ${action === 'paid' ? 'marking this settlement paid' : `${action}ing this settlement`}?`); }
  protected execute(): void { const detail = this.selected(); const action = detail?.pendingAction; if (!detail || !action || this.saving()) return; this.saving.set(detail.settlementId); this.error.set(''); const request = action === 'approve' ? this.api.approve(detail.settlementId) : action === 'reject' ? this.api.reject(detail.settlementId) : this.api.markPaid(detail.settlementId); request.subscribe({ next: value => { this.saving.set(null); this.selected.set(value); this.message.set('Settlement updated.'); this.load(); }, error: error => { this.saving.set(null); this.error.set(error?.status === 409 ? 'This settlement has already changed. Reload and try again.' : 'The settlement action failed.'); } }); }
  protected statusName(value: number | string): string { return ({ 1: 'Pending', 2: 'Approved', 3: 'Paid', 4: 'Rejected' } as Record<string, string>)[String(value)] ?? String(value); }
  protected canApprove(value: number | string): boolean { return this.statusName(value) === 'Pending'; } protected canReject(value: number | string): boolean { return this.statusName(value) === 'Pending'; } protected canPay(value: number | string): boolean { return this.statusName(value) === 'Approved'; }
  protected previousPage(): void { if (this.page() > 1) this.load(this.page() - 1); } protected nextPage(): void { if (this.page() < this.totalPages()) this.load(this.page() + 1); }
}
