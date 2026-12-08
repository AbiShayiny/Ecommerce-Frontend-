import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, Injector, inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { ApiUrl } from './api-url';
import { AuthService } from '../services/auth.service';

export const ANONYMOUS_API_REQUEST = new HttpContextToken<boolean>(() => false);
@Injectable({ providedIn: 'root' })
export class ApiAccessToken {
  private token: string | null = null;
  get(): string | null { return this.token; }
  set(token: string | null): void { this.token = token; }
}
export const apiAuthInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(ApiAccessToken);
  const injector = inject(Injector);
  if (request.context.get(ANONYMOUS_API_REQUEST) || !inject(ApiUrl).isApiUrl(request.url) || request.headers.has('Authorization')) return next(request);
  const access = token.get();
  if (!access) return next(request);
  const auth = injector.get(AuthService);
  const state = auth.session();
  const version = auth.sessionVersion();
  if (state.status !== 'authenticated') return next(request);
  const expired = state.status === 'authenticated' && state.expiresAt <= Date.now();
  const retryable = request.method === 'GET' || request.method === 'HEAD';
  const send = (value: string) => next(request.clone({ setHeaders: { Authorization: `Bearer ${value}` } }));
  if (expired) {
    if (!retryable) return next(request);
    return from(auth.refresh()).pipe(switchMap(ok => ok && auth.sessionVersion() === version && token.get() ? send(token.get()!) : throwError(() => new HttpErrorResponse({ status: 401 }))));
  }
  return send(access).pipe(catchError(error => {
    if (!(error instanceof HttpErrorResponse) || error.status !== 401 || auth.sessionVersion() !== version) return throwError(() => error);
    if (!retryable) { auth.invalidate(); return throwError(() => error); }
    if (token.get() && token.get() !== access) return send(token.get()!);
    return from(auth.refresh()).pipe(switchMap(ok => ok && auth.sessionVersion() === version && token.get() ? send(token.get()!) : throwError(() => error)));
  }));
};
