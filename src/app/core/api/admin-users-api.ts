import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface AdminUserRecord { userId: string; email: string | null; roles: string[]; isActive: boolean; }
export interface AdminUserPage { items: AdminUserRecord[]; page: number; pageSize: number; totalCount: number; }
export interface AdminUserQuery { search: string; role: string; isActive: string; page: number; pageSize: number; }
@Injectable({ providedIn: 'root' })
export class AdminUsersApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  list(query: AdminUserQuery) {
    let params = new HttpParams().set('page', query.page).set('pageSize', query.pageSize);
    if (query.search.trim()) params = params.set('search', query.search.trim());
    if (query.role) params = params.set('role', query.role);
    if (query.isActive) params = params.set('isActive', query.isActive);
    return this.http.get<AdminUserPage>(this.urls.resolve('admin/users'), { params });
  }
  detail(id: string) { return this.http.get<AdminUserRecord>(this.urls.resolve(`admin/users/${encodeURIComponent(id)}`)); }
  setStatus(id: string, isActive: boolean, reason?: string) {
    return this.http.put<{ userId: string; isActive: boolean }>(this.urls.resolve(`admin/users/${encodeURIComponent(id)}/account-status`), { isActive, ...(reason ? { reason } : {}) });
  }
}
