import { HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

// Reserved for future real authentication; deliberately unrelated to mock AuthService.
@Injectable({ providedIn: 'root' })
export class ApiAccessToken {
  private token: string | null = null;
  get(): string | null { return this.token; }
  set(token: string | null): void { this.token = token; }
}

export const apiAuthInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(ApiAccessToken).get();
  if (token && inject(ApiUrl).isApiUrl(request.url) && !request.headers.has('Authorization')) {
    return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
  }
  return next(request);
};
