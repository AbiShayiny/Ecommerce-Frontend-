import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { paymentMethod, paymentStatus, validOrderId } from '../../../../core/api/buyer-orders-api';
import { PaymentApi, PaymentResponse } from '../../../../core/api/payment-api';
import { SupplierOrderPage, SupplierOrderSummary, SupplierOrdersApi } from '../../../../core/api/supplier-orders-api';
import { SettlementPage, SettlementsApi } from '../../../../core/api/settlements-api';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-supplier-payments',
  standalone: true,
  imports: [DecimalPipe, DatePipe],
  templateUrl: './payments.html',
  styleUrl: './payments.scss',
})
export class SupplierPaymentsComponent {
  private readonly auth = inject(AuthService);
  private readonly ordersApi = inject(SupplierOrdersApi);
  private readonly paymentsApi = inject(PaymentApi);
  private readonly settlementsApi = inject(SettlementsApi);
  private readonly destroy = inject(DestroyRef);
  private generation = 0;
  private request = 0;
  private sessionKey = '';
  private confirmationVersion = -1;
  private readonly snapshot = signal<{ version: number; value: SupplierOrderPage } | null>(null);

  protected readonly page = computed(() => {
    const session = this.auth.session();
    const value = this.snapshot();
    return session.status === 'authenticated' && session.role === 'Supplier' &&
      value?.version === this.auth.sessionVersion() ? value.value : null;
  });
  protected readonly supplierOrders = computed(() => this.page()?.items ?? []);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly settlementPage = signal<SettlementPage | null>(null);
  protected readonly settlementLoading = signal(false);
  protected readonly settlementError = signal('');
  protected readonly mustReload = signal(false);
  protected readonly confirmation = signal<SupplierOrderSummary | null>(null);
  protected readonly totalOrderValue = computed(() => this.supplierOrders().reduce((sum, order) => sum + order.total, 0));
  protected readonly awaitingConfirmation = computed(() => this.supplierOrders().filter(order => this.canConfirm(order)).length);
  protected readonly confirmedPayments = computed(() => this.supplierOrders().filter(order => this.isPaid(order.paymentStatus)).length);
  protected readonly paymentMethod = paymentMethod;
  protected readonly paymentStatus = paymentStatus;

  constructor() {
    effect(() => {
      const session = this.auth.session();
      const version = this.auth.sessionVersion();
      const key = JSON.stringify([
        session.status,
        session.status === 'authenticated' ? session.userId : null,
        session.status === 'authenticated' ? session.role : null,
        version,
      ]);
      if (this.sessionKey === key) return;
      this.sessionKey = key;
      this.generation++;
      this.request++;
      this.snapshot.set(null);
      this.loading.set(false);
      this.saving.set(false);
      this.confirmation.set(null);
      this.confirmationVersion = -1;
      this.mustReload.set(false);
      this.error.set('');
      this.message.set('');
      this.settlementPage.set(null);
      this.settlementLoading.set(false);
      this.settlementError.set('');
      if (this.auth.isApprovedSupplier()) untracked(() => this.load());
    });
    this.destroy.onDestroy(() => this.generation++);
  }

  private valid(generation: number, version: number, request: number): boolean {
    return !this.destroy.destroyed && generation === this.generation && version === this.auth.sessionVersion() &&
      request === this.request && this.auth.isApprovedSupplier();
  }

  private validSession(generation: number, version: number): boolean {
    return !this.destroy.destroyed && generation === this.generation && version === this.auth.sessionVersion() && this.auth.isApprovedSupplier();
  }

  protected load(): void {
    if (!this.auth.isApprovedSupplier() || this.saving()) return;
    const generation = this.generation;
    const version = this.auth.sessionVersion();
    const request = ++this.request;
    this.snapshot.set(null);
    this.loading.set(true);
    this.error.set('');
    this.confirmation.set(null);
    this.confirmationVersion = -1;
    this.loadSettlements(generation, version);
    this.ordersApi.list({ page: 1, pageSize: 100 }).subscribe({
      next: value => {
        if (!this.valid(generation, version, request)) return;
        this.loading.set(false);
        if (!this.validPage(value)) {
          this.error.set('Payment records could not be verified.');
          return;
        }
        this.mustReload.set(false);
        this.snapshot.set({ version, value });
      },
      error: error => {
        if (!this.valid(generation, version, request)) return;
        this.loading.set(false);
        this.error.set(error instanceof HttpErrorResponse && error.status === 403
          ? 'You are not authorized to view these payment records.'
          : 'Payment records are unavailable. Please retry.');
      },
    });
  }

  protected loadSettlements(generation = this.generation, version = this.auth.sessionVersion()): void {
    if (!this.auth.isApprovedSupplier()) return;
    this.settlementLoading.set(true);
    this.settlementError.set('');
    this.settlementsApi.supplierList({ page: 1, pageSize: 100 }).subscribe({
      next: value => {
        if (!this.validSession(generation, version)) return;
        this.settlementLoading.set(false);
        if (!this.validSettlementPage(value)) { this.settlementError.set('Settlement records could not be verified.'); return; }
        this.settlementPage.set(value);
      },
      error: error => {
        if (!this.validSession(generation, version)) return;
        this.settlementLoading.set(false);
        this.settlementError.set(error instanceof HttpErrorResponse && error.status === 403 ? 'You are not authorized to view settlement records.' : 'Settlement records are unavailable. Please retry.');
      },
    });
  }

  protected canConfirm(order: SupplierOrderSummary): boolean {
    if (order.orderPaymentState !== 1 && order.orderPaymentState !== 'AwaitingPayment') return false;
    if (order.paymentMethod === 1 || order.paymentMethod === 'OnlinePaymentAndCollect') {
      return order.paymentStatus === 2 || order.paymentStatus === 'PendingSupplierVerification';
    }
    return (order.paymentMethod === 2 || order.paymentMethod === 'PayOnCollection') &&
      (order.paymentStatus === 1 || order.paymentStatus === 'Unpaid');
  }

  protected isPaid(value: number | string | null): boolean {
    return value === 3 || value === 'Paid';
  }

  protected prepare(orderId: string): void {
    if (this.saving() || this.mustReload() || !this.auth.isApprovedSupplier()) return;
    const order = this.page()?.items.find(item => item.orderId === orderId);
    if (!order || !this.canConfirm(order)) return;
    this.error.set('');
    this.message.set('');
    this.confirmationVersion = this.auth.sessionVersion();
    this.confirmation.set(order);
  }

  protected confirm(): void {
    const order = this.confirmation();
    if (!order || this.confirmationVersion !== this.auth.sessionVersion() || this.saving() ||
      this.mustReload() || !this.auth.isApprovedSupplier() || !this.canConfirm(order)) return;
    const generation = this.generation;
    const version = this.auth.sessionVersion();
    const request = ++this.request;
    this.saving.set(true);
    this.error.set('');
    this.paymentsApi.confirm(order.orderId, true, order.total).subscribe({
      next: value => {
        if (!this.valid(generation, version, request)) return;
        this.saving.set(false);
        this.confirmation.set(null);
        if (!this.validPaymentResponse(value, order)) {
          this.mustReload.set(true);
          this.error.set('The payment result could not be verified. Reload payment records.');
          return;
        }
        this.message.set('Payment confirmed. Refreshing payment records.');
        this.load();
      },
      error: error => {
        if (!this.valid(generation, version, request)) return;
        this.saving.set(false);
        this.confirmation.set(null);
        this.mustReload.set(true);
        this.error.set(this.confirmationError(error));
      },
    });
  }

  private validPage(value: SupplierOrderPage): boolean {
    return !!value && Array.isArray(value.items) && Number.isInteger(value.page) &&
      Number.isInteger(value.pageSize) && Number.isInteger(value.totalCount) && Number.isInteger(value.totalPages) &&
      value.items.every(item => item && validOrderId(item.orderId) && Number.isFinite(item.total) &&
        typeof item.currency === 'string' && item.currency.length === 3);
  }

  private validPaymentResponse(value: PaymentResponse, order: SupplierOrderSummary): boolean {
    return !!value && value.orderId?.toLowerCase() === order.orderId.toLowerCase() &&
      Number.isFinite(value.amountDue) && value.amountDue === order.total && this.isPaid(value.status);
  }

  protected settlementStatus(value: number | string): string {
    return ({ 1: 'Pending', 2: 'Approved', 3: 'Paid', 4: 'Rejected' } as Record<string, string>)[String(value)] ?? String(value);
  }

  private validSettlementPage(value: SettlementPage): boolean {
    return !!value && Array.isArray(value.items) && Number.isInteger(value.page) && Number.isInteger(value.totalCount) &&
      value.items.every(item => item && typeof item.settlementId === 'string' && typeof item.orderId === 'string' && Number.isFinite(item.orderAmount) && Number.isFinite(item.commissionAmount) && Number.isFinite(item.netAmount) && typeof item.currency === 'string' && item.currency.length === 3);
  }

  private confirmationError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) return 'The payment confirmation was rejected. Reload payment records.';
      if (error.status === 403) return 'You are not authorized to confirm this payment.';
      if (error.status === 404) return 'The order or payment record was not found. Reload payment records.';
      if (error.status === 409) return 'This payment is no longer eligible for confirmation. Reload payment records.';
    }
    return 'The payment result could not be confirmed. Reload payment records before trying again.';
  }
}
