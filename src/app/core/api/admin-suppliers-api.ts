import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export type SupplierStatus = 1 | 2 | 3;
export interface SupplierListItem { id: number; accountEmail: string; businessName: string; businessRegistrationNumber: string | null; businessType: string | null; ownerContactName: string; phone: string; businessOfficialMail: string | null; district: string; approvalStatus: SupplierStatus; isActive: boolean; }
export interface SupplierPage { items: SupplierListItem[]; page: number; pageSize: number; totalCount: number; totalPages: number; hasPreviousPage: boolean; hasNextPage: boolean; }
export interface SupplierDetails extends SupplierListItem { rejectionReason: string | null; businessAddress: string; cityOrTown: string | null; companyDescription: string | null; ownerMobileNumber: string | null; selectedCategories: { categoryId: number; categoryName: string; isActive: boolean }[]; reviewHistory: { previousApprovalStatus: SupplierStatus; resultingApprovalStatus: SupplierStatus; rejectionReason: string | null; reviewedByAdminId: string; reviewedAtUtc: string }[]; }
export interface PendingSupplier { id: number; email: string; businessName: string; ownerContactName: string; phone: string; district: string; approvalStatus: SupplierStatus; }
export interface SupplierQuery { page: number; pageSize: number; businessName: string; accountEmail: string; approvalStatus: string; isActive: string; }
@Injectable({ providedIn: 'root' })
export class AdminSuppliersApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  list(query: SupplierQuery) {
    let params = new HttpParams().set('page', query.page).set('pageSize', query.pageSize);
    if (query.businessName.trim()) params = params.set('businessName', query.businessName.trim());
    if (query.accountEmail.trim()) params = params.set('accountEmail', query.accountEmail.trim());
    if (query.approvalStatus) params = params.set('approvalStatus', query.approvalStatus);
    if (query.isActive) params = params.set('isActive', query.isActive);
    return this.http.get<SupplierPage>(this.urls.resolve('admin/suppliers'), { params });
  }
  pending() { return this.http.get<PendingSupplier[]>(this.urls.resolve('admin/suppliers/pending')); }
  detail(id: number) { return this.http.get<SupplierDetails>(this.urls.resolve(`admin/suppliers/${id}`)); }
  document(id: number, type: 'NicFront' | 'NicBack') { return this.http.get(this.urls.resolve(`admin/suppliers/${id}/documents/${type}`), { responseType: 'blob' }); }
  approve(id: number) { return this.http.post<PendingSupplier>(this.urls.resolve(`admin/suppliers/${id}/approve`), null); }
  reject(id: number, rejectionReason: string) { return this.http.post<PendingSupplier>(this.urls.resolve(`admin/suppliers/${id}/reject`), { rejectionReason }); }
}
