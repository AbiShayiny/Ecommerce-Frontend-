import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { SettlementsApi } from './settlements-api';

describe('settlements API transport', () => {
  let api: SettlementsApi; let backend: HttpTestingController; let urls: ApiUrl;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(SettlementsApi); backend = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
  });
  afterEach(() => backend.verify());

  it('maps supplier listing and detail calls to read-only settlement endpoints', () => {
    api.supplierList({ page: 1, pageSize: 25, status: 'Pending' }).subscribe();
    const list = backend.expectOne(request => request.url === urls.resolve('supplier/settlements')); expect(list.request.method).toBe('GET');
    expect(list.request.params.get('status')).toBe('Pending'); list.flush({ items: [], page: 1, pageSize: 25, totalCount: 0, totalPages: 0 });
    api.supplierGet('settlement-1').subscribe();
    const detail = backend.expectOne(request => request.url === urls.resolve('supplier/settlements/settlement-1')); expect(detail.request.method).toBe('GET'); detail.flush({});
  });

  it('maps admin list and transition actions to the backend contract', () => {
    api.adminList({ page: 2, pageSize: 25, status: 'Pending', supplierId: 10, orderId: 'order-1' }).subscribe();
    const list = backend.expectOne(request => request.url === urls.resolve('admin/settlements'));
    expect(list.request.method).toBe('GET');
    expect(list.request.params.get('page')).toBe('2'); expect(list.request.params.get('pageSize')).toBe('25');
    expect(list.request.params.get('status')).toBe('Pending'); expect(list.request.params.get('supplierId')).toBe('10'); expect(list.request.params.get('orderId')).toBe('order-1');
    list.flush({ items: [], page: 2, pageSize: 25, totalCount: 0, totalPages: 0 });
    api.adminGet('s-1').subscribe();
    const detail = backend.expectOne(urls.resolve('admin/settlements/s-1')); expect(detail.request.method).toBe('GET'); detail.flush({ settlementId: 's-1' });
    for (const [call, path] of [[() => api.approve('s-1'), 'admin/settlements/s-1/approve'], [() => api.reject('s-1'), 'admin/settlements/s-1/reject'], [() => api.markPaid('s-1'), 'admin/settlements/s-1/mark-paid']] as const) {
      call().subscribe(); const request = backend.expectOne(url => url.url === urls.resolve(path)); expect(request.request.method).toBe('PUT'); expect(request.request.body).toBeNull(); request.flush({});
    }
  });
});
