import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface AdminReportSummary { totalOrders: number; pendingOrders: number; completedOrders: number; cancelledOrders: number | null; eligiblePaidCodOrders: number; totalRevenue: number; commissionAmount: number; supplierNetAmount: number; totalBuyers: number; totalSuppliers: number; totalProducts: number; }
export interface AdminReportOrderStatus { status: string; orderCount: number; }
export interface AdminReportMonthlySales { year: number; month: number; label: string; orderCount: number; revenue: number; }
export interface AdminReportSupplierPerformance { supplierId: number; supplierBusinessName: string; orderCount: number; revenue: number; }
export interface AdminReportProductPerformance { productId: number; productName: string; unitsSold: number; revenue: number; }
export interface AdminReportCategoryPerformance { categoryId: number; categoryName: string; unitsSold: number; revenue: number; }
export interface AdminReportResponse { fromUtc: string; toUtc: string; summary: AdminReportSummary; orderStatusBreakdown: AdminReportOrderStatus[]; monthlySales: AdminReportMonthlySales[]; supplierPerformance: AdminReportSupplierPerformance[]; productPerformance: AdminReportProductPerformance[]; categoryPerformance: AdminReportCategoryPerformance[]; }

@Injectable({ providedIn: 'root' })
export class AdminReportsApi {
  private readonly http = inject(HttpClient); private readonly urls = inject(ApiUrl);
  get(fromUtc: string, toUtc: string) { const params = new HttpParams().set('fromUtc', fromUtc).set('toUtc', toUtc); return this.http.get<AdminReportResponse>(this.urls.resolve('admin/reports'), { params }); }
}
