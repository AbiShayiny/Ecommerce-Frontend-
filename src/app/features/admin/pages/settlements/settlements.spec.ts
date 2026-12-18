import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { SettlementDetails, SettlementSummary } from '../../../../core/api/settlements-api';
import { AdminSettlementsComponent } from './settlements';

const pending: SettlementSummary = {
  settlementId: 'settlement-pending', orderId: 'order-1', supplierId: 7, supplierBusinessName: 'Test supplier',
  orderAmount: 100, commissionAmount: 10, netAmount: 90, currency: 'USD', settlementStatus: 'Pending',
  createdAtUtc: '2026-12-01T00:00:00Z', approvedAtUtc: null, rejectedAtUtc: null, paidAtUtc: null,
};
const approved: SettlementSummary = { ...pending, settlementId: 'settlement-approved', orderId: 'order-2', settlementStatus: 'Approved' };
const detail: SettlementDetails = { ...pending, paymentMethod: 'CashOnDelivery', paymentStatus: 'Confirmed', paymentConfirmedAtUtc: '2026-12-02T00:00:00Z' };
const page = { items: [pending, approved], page: 1, pageSize: 25, totalCount: 26, totalPages: 2 };

describe('AdminSettlementsComponent', () => {
  let fixture: ComponentFixture<AdminSettlementsComponent>;
  let component: AdminSettlementsComponent & any;
  let backend: HttpTestingController;
  let urls: ApiUrl;

  function start() {
    fixture = TestBed.createComponent(AdminSettlementsComponent);
    component = fixture.componentInstance as any;
    fixture.detectChanges();
    backend = TestBed.inject(HttpTestingController);
    urls = TestBed.inject(ApiUrl);
    return backend.expectOne(r => r.url === urls.resolve('admin/settlements'));
  }

  beforeEach(() => TestBed.configureTestingModule({ imports: [AdminSettlementsComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => { backend.verify(); fixture?.destroy(); });

  it('renders loading and settlement rows with actions available for the current statuses', () => {
    const request = start();
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('25');
    expect(fixture.nativeElement.textContent).toContain('Loading settlements');
    request.flush(page);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Test supplier');
    const rows = [...fixture.nativeElement.querySelectorAll('tbody tr')] as HTMLElement[];
    expect(rows).toHaveLength(2);
    const labels = (row: HTMLElement) => [...row.querySelectorAll('button')].map(button => button.textContent?.trim());
    expect(labels(rows[0])).toContain('Approve');
    expect(labels(rows[0])).toContain('Reject');
    expect(labels(rows[0])).not.toContain('Mark paid');
    expect(labels(rows[1])).toContain('Mark paid');
    expect(labels(rows[1])).not.toContain('Approve');
    expect(labels(rows[1])).not.toContain('Reject');
  });

  it('sends filters and the selected page, and reports empty and authorization states', () => {
    const initial = start(); initial.flush(page);
    component.statusFilter.set('Pending'); component.supplierFilter.set(' 7 '); component.orderFilter.set(' order-1 ');
    component.load(1);
    const filtered = backend.expectOne(r => r.url === urls.resolve('admin/settlements'));
    expect(filtered.request.params.get('status')).toBe('Pending');
    expect(filtered.request.params.get('supplierId')).toBe('7');
    expect(filtered.request.params.get('orderId')).toBe('order-1');
    filtered.flush({ ...page, items: [], totalCount: 0, totalPages: 1 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No settlements match');

    component.load();
    backend.expectOne(r => r.url === urls.resolve('admin/settlements')).flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('not authorized');
  });

  it('loads details, supports confirmation cancellation and executes an approved action once', () => {
    const initial = start(); initial.flush(page);
    component.view(pending);
    const get = backend.expectOne(urls.resolve('admin/settlements/settlement-pending'));
    expect(get.request.method).toBe('GET'); get.flush(detail);
    expect(component.selected().paymentMethod).toBe('CashOnDelivery');

    component.prepare(pending, 'approve');
    expect(component.message()).toContain('Confirm');
    component.selected.set(null); component.message.set('');
    expect(component.selected()).toBeNull();

    component.prepare(pending, 'approve');
    component.execute(); component.execute();
    const update = backend.expectOne(urls.resolve('admin/settlements/settlement-pending/approve'));
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toBeNull();
    backend.expectNone(urls.resolve('admin/settlements/settlement-pending/approve'));
    update.flush({ ...detail, settlementStatus: 'Approved' });
    const reload = backend.expectOne(r => r.url === urls.resolve('admin/settlements') && r.params.get('page') === '1');
    reload.flush({ ...page, items: [{ ...pending, settlementStatus: 'Approved' }] });
    expect(component.message()).toBe('Settlement updated.');
    expect(component.saving()).toBeNull();
  });

  it('reports transition conflicts and detail failures', () => {
    const initial = start(); initial.flush(page);
    component.view(pending);
    backend.expectOne(urls.resolve('admin/settlements/settlement-pending')).flush({}, { status: 500, statusText: 'Server Error' });
    expect(component.error()).toContain('details are unavailable');

    component.prepare(pending, 'reject'); component.execute();
    backend.expectOne(urls.resolve('admin/settlements/settlement-pending/reject')).flush({}, { status: 409, statusText: 'Conflict' });
    expect(component.error()).toContain('already changed');
    expect(component.saving()).toBeNull();
  });
});
