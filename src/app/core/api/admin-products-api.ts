
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
import { Observable } from 'rxjs';

export interface PendingProductImage {
  imageId: number;
  productId: number;
  productName: string;
  supplierId: number;
  supplierBusinessName: string;
  moderationStatus: string;
  rejectionReason?: string | null;
  displayOrder: number;
  isPrimary: boolean;
  productStatus: string;
  productModerationStatus: string;
  supplierApprovalStatus: string;
  supplierAccountActive: boolean;
  categoryActive: boolean;
  previewUrl: string;
}

export interface PendingProductImages {
  items: PendingProductImage[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface ImageModerationResponse {
  productId: number;
  imageId: number;
  moderationStatus: string;
  rejectionReason: string | null;
  displayOrder: number;
  isPrimary: boolean;
  previewUrl: string;
}

export interface ImageModerationHistory {
  id: string;
  imageId: number;
  adminUserId: string;
  previousStatus: string;
  newStatus: string;
  reason: string | null;
  occurredAtUtc: string;
}

export type AdminImageStatus = 'Pending' | 'Approved' | 'Rejected';

export interface ProductModerationItem {
  productId: number;
  productName: string;
  categoryId: number;
  categoryName: string;
  price: number;
  stockQuantity: number;
  productStatus: string;
  moderationStatus: 'Active' | 'Suspended';
  suspensionReason: string | null;
  pendingImageCount: number;
  approvedImageCount: number;
  rejectedImageCount: number;
  supplierId: number;
  supplierBusinessName: string;
  supplierApprovalStatus: string;
  supplierAccountActive: boolean;
}

export interface ProductModerationPage {
  items: ProductModerationItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface AdminDiscoveryItem {
  productId: number; productName: string; categoryId: number; price: number;
  stockQuantity: number; productStatus: string; moderationStatus: string;
  suspensionReason: string | null; supplierId: number;
}
export interface AdminDiscoveryPage {
  items: AdminDiscoveryItem[]; page: number; pageSize: number; totalCount: number;
  totalPages: number; hasPreviousPage: boolean; hasNextPage: boolean;
}

@Injectable({ providedIn: 'root' })
export class AdminProductsApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);

  // Local image moderation listing
  list(
    page: number,
    pageSize = 25,
    search = '',
    status?: AdminImageStatus
  ) {
    let params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    if (search.trim()) params = params.set('search', search.trim());
    if (status) params = params.set('status', status);

    return this.http.get<PendingProductImages>(
      this.urls.resolve('admin/product-images'),
      { params }
    );
  }

  // Develop pending image listing
  pending(page: number, pageSize = 25) {
    return this.http.get<PendingProductImages>(
      this.urls.resolve('admin/products/images/pending'),
      {
        params: new HttpParams()
          .set('page', page)
          .set('pageSize', pageSize)
      }
    );
  }

  // Develop image moderation listing
  imagesForModeration(
    page: number,
    pageSize = 25,
    moderationStatus?: string,
    search?: string
  ) {
    let params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    if (moderationStatus) {
      params = params.set('status', moderationStatus);
    }

    if (search) params = params.set('search', search);

    return this.http.get<PendingProductImages>(
      this.urls.resolve('admin/products/images'),
      { params }
    );
  }

  // Image preview
  preview(productId: number, imageId: number) {
    return this.http.get(
      this.urls.resolve(
        `admin/products/images/${productId}/images/${imageId}`
      ),
      { responseType: 'blob' }
    );
  }

  // Image moderation
  moderateImage(
    productId: number,
    imageId: number,
    moderationStatus: 'Approved' | 'Rejected',
    rejectionReason?: string
  ) {
    return this.http.put<ImageModerationResponse>(
      this.urls.resolve(
        `admin/products/images/${productId}/images/${imageId}/moderation-status`
      ),
      {
        moderationStatus,
        ...(rejectionReason ? { rejectionReason } : {})
      }
    );
  }

  // Local image moderation history
  history(imageId: number) {
    return this.http.get<ImageModerationHistory[]>(
      this.urls.resolve(`admin/product-images/${imageId}/history`)
    );
  }

  // Develop product moderation discovery.
  discover(
    page: number,
    pageSize = 25,
    filters: {
      search?: string;
      productStatus?: string;
      moderationStatus?: string;
      categoryId?: number;
      supplierId?: number;
    } = {}
  ): Observable<AdminDiscoveryPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '') params = params.set(key, value);
    }
    return this.http.get<AdminDiscoveryPage>(this.urls.resolve('admin/products'), { params });
  }

  // Develop product suspension / reinstatement
  moderateProduct(
    productId: number,
    moderationStatus: 'Active' | 'Suspended',
    reason?: string
  ) {
    return this.http.put<{
      productId: number;
      moderationStatus: string;
    }>(
      this.urls.resolve(
        `admin/products/${productId}/moderation-status`
      ),
      {
        moderationStatus,
        reason: reason ?? null
      }
    );
  }
}
