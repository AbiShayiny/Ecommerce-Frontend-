import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface ProductSpecification { key: string; value: string; }
export interface SupplierProductItem { id: number; categoryId: number; name: string; price: number; stockQuantity: number; status: number | string; moderationStatus: number | string; createdAt: string; }
export interface SupplierProductPage { items: SupplierProductItem[]; page: number; pageSize: number; totalCount: number; totalPages: number; }
export interface SupplierProductDetail extends SupplierProductItem { supplierId: number; category: { id: number; code: string; name: string } | null; description: string; warrantyDurationMonths: number; suspensionReason: string | null; updatedAt: string | null; specifications: ProductSpecification[]; images: SupplierProductImage[]; }
export interface SupplierProductImage { id: number; imageUrl: string | null; displayOrder: number; isPrimary: boolean; moderationStatus: number | string; rejectionReason: string | null; }
export interface SupplierProductState { id: number; status: number | string; moderationStatus: number | string; }
export interface UpdateSupplierProduct extends CreateSupplierProduct { expectedStockQuantity: number; }
export interface CreateSupplierProduct { name: string; description: string; categoryId: number; price: number; stockQuantity: number; warrantyDurationMonths: number; specifications: ProductSpecification[]; }
@Injectable({ providedIn: 'root' })
export class SupplierProductsApi {
  private readonly http = inject(HttpClient); private readonly urls = inject(ApiUrl);
  list(query: Record<string, string | number>) { let params = new HttpParams(); for (const [key,value] of Object.entries(query)) if (value != null && value !== '') params = params.set(key, String(value)); return this.http.get<SupplierProductPage>(this.urls.resolve('supplier/products'), { params }); }
  detail(id: number) { return this.http.get<SupplierProductDetail>(this.urls.resolve(`supplier/products/${id}`)); }
  update(id: number, body: UpdateSupplierProduct) { return this.http.put<SupplierProductDetail>(this.urls.resolve(`supplier/products/${id}`), body); }
  publish(id: number) { return this.http.put<SupplierProductState>(this.urls.resolve(`supplier/products/${id}/publish`), null); }
  deactivate(id: number) { return this.http.put<SupplierProductState>(this.urls.resolve(`supplier/products/${id}/deactivate`), null); }
  create(body: CreateSupplierProduct) { return this.http.post<SupplierProductDetail>(this.urls.resolve('supplier/products'), body); }
}
export function productStatus(value: number | string): string { return ({ 1: 'Draft', 2: 'Published', 3: 'Deactivated' } as Record<string, string>)[String(value)] ?? String(value); }
export function moderationStatus(value: number | string): string { return ({ 1: 'Active', 2: 'Suspended' } as Record<string, string>)[String(value)] ?? String(value); }
