import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface SettlementSummary {
  settlementId: string; orderId: string; supplierId: number; supplierBusinessName: string;
  orderAmount: number; commissionAmount: number; netAmount: number; currency: string;
  settlementStatus: number | string; createdAtUtc: string; approvedAtUtc: string | null;
  rejectedAtUtc: string | null; paidAtUtc: string | null;
}
export interface SettlementDetails extends SettlementSummary {
  paymentMethod: number | string; paymentStatus: number | string; paymentConfirmedAtUtc: string | null;
}
export interface SettlementPage { items: SettlementSummary[]; page: number; pageSize: number; totalCount: number; totalPages: number; }
export interface SettlementQuery { page?: number; pageSize?: number; status?: string; orderId?: string; }
export interface AdminSettlementQuery extends SettlementQuery { supplierId?: number | string; }

@Injectable({ providedIn: 'root' })
export class SettlementsApi {
  private readonly http = inject(HttpClient); private readonly urls = inject(ApiUrl);
  supplierList(query: SettlementQuery = {}) { return this.http.get<SettlementPage>(this.urls.resolve('supplier/settlements'), { params: this.params(query) }); }
  supplierGet(id: string) { return this.http.get<SettlementDetails>(this.urls.resolve(`supplier/settlements/${id}`)); }
  adminList(query: AdminSettlementQuery = {}) { return this.http.get<SettlementPage>(this.urls.resolve('admin/settlements'), { params: this.params(query) }); }
  adminGet(id: string) { return this.http.get<SettlementDetails>(this.urls.resolve(`admin/settlements/${id}`)); }
  approve(id: string) { return this.http.put<SettlementDetails>(this.urls.resolve(`admin/settlements/${id}/approve`), null); }
  reject(id: string) { return this.http.put<SettlementDetails>(this.urls.resolve(`admin/settlements/${id}/reject`), null); }
  markPaid(id: string) { return this.http.put<SettlementDetails>(this.urls.resolve(`admin/settlements/${id}/mark-paid`), null); }
  private params(query: object): HttpParams { let params = new HttpParams(); for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value)); return params; }
}
