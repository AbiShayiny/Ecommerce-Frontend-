import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
import { SupplierProductImage } from './supplier-products-api';
@Injectable({ providedIn: 'root' })
export class SupplierProductImagesApi {
  private readonly http = inject(HttpClient); private readonly urls = inject(ApiUrl);
  upload(productId: number, file: File) { const form = new FormData(); form.append('file', file, file.name); return this.http.post<SupplierProductImage>(this.urls.resolve(`supplier/products/${productId}/images`), form); }
  delete(productId: number, imageId: number) { return this.http.delete<void>(this.urls.resolve(`supplier/products/${productId}/images/${imageId}`)); }
  reorder(productId: number, imageIds: number[]) { return this.http.put<SupplierProductImage[]>(this.urls.resolve(`supplier/products/${productId}/images/order`), { imageIds }); }
}
