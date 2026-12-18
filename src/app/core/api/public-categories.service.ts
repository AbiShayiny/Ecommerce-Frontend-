import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiUrl } from './api-url';
import { ANONYMOUS_API_REQUEST } from './api-auth.interceptor';

export interface PublicCategory { id: number; code: string; name: string; description: string | null; parentId: number | null; parentCategoryId: number | null; isActive: boolean; }

@Injectable({ providedIn: 'root' })
export class PublicCategoriesService {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  list() {
    return this.http.get<unknown>(this.urls.resolve('categories'), { context: new HttpContext().set(ANONYMOUS_API_REQUEST, true) }).pipe(map(value => {
      if (!Array.isArray(value) || !value.every(item => item && Number.isInteger(item.id) && typeof item.code === 'string' && typeof item.name === 'string' && (item.description === null || typeof item.description === 'string') && (item.parentId === null || Number.isInteger(item.parentId)) && (item.parentCategoryId === null || Number.isInteger(item.parentCategoryId)) && typeof item.isActive === 'boolean')) throw new Error('Unexpected category response');
      return value as PublicCategory[];
    }));
  }
}
