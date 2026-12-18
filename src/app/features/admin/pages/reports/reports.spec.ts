import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AdminReportsComponent } from './reports';

const report = {
  fromUtc: '2026-12-01T00:00:00Z', toUtc: '2026-12-31T00:00:00Z',
  summary: { totalOrders: 3, pendingOrders: 1, completedOrders: 2, cancelledOrders: null, eligiblePaidCodOrders: 2, totalRevenue: 300.01, commissionAmount: 15, supplierNetAmount: 285.01, totalBuyers: 4, totalSuppliers: 2, totalProducts: 7 },
  orderStatusBreakdown: [{ status: 'PaymentConfirmed', orderCount: 2 }, { status: 'AwaitingPayment', orderCount: 1 }],
  monthlySales: [{ year: 2026, month: 12, label: 'Dec 2026', orderCount: 2, revenue: 300.01 }],
  supplierPerformance: [{ supplierId: 1, supplierBusinessName: 'Live Supplier', orderCount: 2, revenue: 300.01 }],
  productPerformance: [{ productId: 5, productName: 'Live Laptop', unitsSold: 2, revenue: 300.01 }],
  categoryPerformance: [{ categoryId: 3, categoryName: 'Computers', unitsSold: 2, revenue: 300.01 }],
};

describe('AdminReportsComponent', () => {
  let fixture: ComponentFixture<AdminReportsComponent>; let backend: HttpTestingController; let urls: ApiUrl;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AdminReportsComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(AdminReportsComponent); backend = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
  });
  afterEach(() => backend.verify());

  it('shows loading then renders API metrics and chart data', () => {
    expect((fixture.componentInstance as any).loading()).toBe(true);
    const request = backend.expectOne(item => item.url === urls.resolve('admin/reports'));
    request.flush(report); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('LKR 300.01');
    expect(fixture.nativeElement.textContent).toContain('Live Supplier');
    expect(fixture.nativeElement.textContent).toContain('Live Laptop');
    expect(fixture.nativeElement.textContent).toContain('Payment Confirmed');
    expect((fixture.nativeElement.querySelector('.bar-fill') as HTMLElement).style.width).toBe('100%');
  });

  it('renders empty report collections without mock rows', () => {
    const empty = { ...report, summary: { ...report.summary, totalOrders: 0, eligiblePaidCodOrders: 0, totalRevenue: 0, commissionAmount: 0, supplierNetAmount: 0 }, orderStatusBreakdown: [], monthlySales: [], supplierPerformance: [], productPerformance: [] };
    backend.expectOne(item => item.url === urls.resolve('admin/reports')).flush(empty); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No eligible paid COD sales in this period.');
    expect(fixture.nativeElement.textContent).not.toContain('Live Supplier');
  });

  it('shows a retryable error when the report API fails', () => {
    backend.expectOne(item => item.url === urls.resolve('admin/reports')).flush({}, { status: 503, statusText: 'Unavailable' }); fixture.detectChanges();
    expect((fixture.componentInstance as any).error()).toBe('Reports are unavailable. Please retry.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
  });
});
