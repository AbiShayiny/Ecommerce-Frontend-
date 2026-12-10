import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface PendingProductImage { imageId: number; productId: number; productName: string; supplierId: number; supplierBusinessName: string; moderationStatus: string; displayOrder: number; isPrimary: boolean; productStatus: string; productModerationStatus: string; supplierApprovalStatus: string; supplierAccountActive: boolean; categoryActive: boolean; previewUrl: string; }
export interface PendingProductImages { items: PendingProductImage[]; page: number; pageSize: number; totalCount: number; totalPages: number; hasPreviousPage: boolean; hasNextPage: boolean; }
export interface ImageModerationResponse { productId: number; imageId: number; moderationStatus: string; rejectionReason: string | null; displayOrder: number; isPrimary: boolean; previewUrl: string; }
export interface ProductModerationItem { productId:number; productName:string; categoryId:number; categoryName:string; price:number; stockQuantity:number; productStatus:string; moderationStatus:'Active'|'Suspended'; suspensionReason:string|null; pendingImageCount:number; approvedImageCount:number; rejectedImageCount:number; supplierId:number; supplierBusinessName:string; supplierApprovalStatus:string; supplierAccountActive:boolean; }
export interface ProductModerationPage { items:ProductModerationItem[]; page:number; pageSize:number; totalCount:number; totalPages:number; hasPreviousPage:boolean; hasNextPage:boolean; }
@Injectable({ providedIn: 'root' })
export class AdminProductsApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  pending(page: number, pageSize = 25) { return this.http.get<PendingProductImages>(this.urls.resolve('admin/products/images/pending'), { params: new HttpParams().set('page', page).set('pageSize', pageSize) }); }
  discover(page:number,pageSize=25,filters:{search?:string;productStatus?:string;moderationStatus?:string;supplierStatus?:string;categoryId?:number}={}) { let params=new HttpParams().set('page',page).set('pageSize',pageSize);for(const [key,value] of Object.entries(filters))if(value!==undefined&&value!=='')params=params.set(key,value);return this.http.get<ProductModerationPage>(this.urls.resolve('admin/products/moderation'),{params}); }
  imagesForModeration(page:number,pageSize=25,moderationStatus?:string,search?:string) { let params=new HttpParams().set('page',page).set('pageSize',pageSize);if(moderationStatus)params=params.set('moderationStatus',moderationStatus);if(search)params=params.set('search',search);return this.http.get<PendingProductImages>(this.urls.resolve('admin/products/images/moderation'),{params}); }
  preview(productId: number, imageId: number) { return this.http.get(this.urls.resolve(`admin/products/${productId}/images/${imageId}`), { responseType: 'blob' }); }
  moderateImage(productId: number, imageId: number, moderationStatus: 'Approved' | 'Rejected', rejectionReason?: string) { return this.http.put<ImageModerationResponse>(this.urls.resolve(`admin/products/${productId}/images/${imageId}/moderation-status`), { moderationStatus, ...(rejectionReason ? { rejectionReason } : {}) }); }
  moderateProduct(productId: number, moderationStatus: 'Active' | 'Suspended', reason?: string) { return this.http.put<{ productId: number; moderationStatus: string }>(this.urls.resolve(`admin/products/${productId}/moderation-status`), { moderationStatus, reason: reason ?? null }); }
}
