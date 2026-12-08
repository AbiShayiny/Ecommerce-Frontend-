import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface AdminCategory { id: number; code: string; name: string; description: string | null; parentId: number | null; parentCategoryId: number | null; isActive: boolean; rowVersion: string; }
export interface CategoryCreate { code: string; name: string; description: string | null; parentId: number | null; }
export interface CategoryUpdate { name: string; description: string | null; parentId: number | null; isActive: boolean; rowVersion: string; }
@Injectable({ providedIn: 'root' })
export class AdminCategoriesApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  list() { return this.http.get<AdminCategory[]>(this.urls.resolve('admin/categories')); }
  detail(id: number) { return this.http.get<AdminCategory>(this.urls.resolve(`admin/categories/${id}`)); }
  create(body: CategoryCreate) { return this.http.post<AdminCategory>(this.urls.resolve('admin/categories'), body); }
  update(id: number, body: CategoryUpdate) { return this.http.put<AdminCategory>(this.urls.resolve(`admin/categories/${id}`), body); }
  deactivate(id: number) { return this.http.patch<AdminCategory>(this.urls.resolve(`admin/categories/${id}/deactivate`), null); }
  reactivate(id: number) { return this.http.patch<AdminCategory>(this.urls.resolve(`admin/categories/${id}/reactivate`), null); }
}
