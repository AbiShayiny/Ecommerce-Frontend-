import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminReportResponse, AdminReportsApi } from '../../../../core/api/admin-reports-api';

@Component({ selector: 'app-admin-reports', standalone: true, imports: [DecimalPipe, FormsModule], templateUrl: './reports.html', styleUrl: './reports.scss' })
export class AdminReportsComponent {
  private readonly api = inject(AdminReportsApi);
  protected readonly dateRange = signal('30d');
  protected readonly report = signal<AdminReportResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly maxMonthlyRevenue = computed(() => Math.max(0, ...(this.report()?.monthlySales ?? []).map(item => item.revenue)));

  constructor() { this.load(); }

  protected load(): void {
    const days = Number.parseInt(this.dateRange().replace('d', ''), 10);
    const to = new Date(); const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
    this.loading.set(true); this.error.set('');
    this.api.get(from.toISOString(), to.toISOString()).subscribe({
      next: value => { this.loading.set(false); if (!this.validReport(value)) { this.report.set(null); this.error.set('Report data could not be verified.'); return; } this.report.set(value); },
      error: error => { this.loading.set(false); this.report.set(null); this.error.set(error instanceof HttpErrorResponse && error.status === 403 ? 'You are not authorized to view reports.' : 'Reports are unavailable. Please retry.'); },
    });
  }

  protected barWidth(revenue: number): number { const max = this.maxMonthlyRevenue(); return max > 0 ? Math.round((revenue / max) * 100) : 0; }
  protected statusLabel(status: string): string { return status === 'PaymentConfirmed' ? 'Payment Confirmed' : status === 'AwaitingPayment' ? 'Awaiting Payment' : status; }
  private validReport(value: AdminReportResponse): boolean { return !!value && !!value.summary && Array.isArray(value.orderStatusBreakdown) && Array.isArray(value.monthlySales) && Array.isArray(value.supplierPerformance) && Array.isArray(value.productPerformance) && Array.isArray(value.categoryPerformance) && Object.entries(value.summary).every(([key, item]) => key === 'cancelledOrders' ? item === null || (typeof item === 'number' && Number.isFinite(item)) : typeof item === 'number' && Number.isFinite(item)); }
}
