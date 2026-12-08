import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export interface AdminProfile { userId: string; email: string | null; phoneNumber: string | null; role: string; isActive: boolean; }
@Injectable({ providedIn: 'root' })
export class AdminProfileApi {
  private readonly http = inject(HttpClient); private readonly urls = inject(ApiUrl);
  get() { return this.http.get<AdminProfile>(this.urls.resolve('admin/profile')); }
  update(phoneNumber: string | null) { return this.http.put<AdminProfile>(this.urls.resolve('admin/profile'), { phoneNumber }); }
}
