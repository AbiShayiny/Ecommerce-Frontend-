import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../services/auth.service';
import { ApiUrl } from './api-url';
import { ApiAccessToken, apiAuthInterceptor } from './api-auth.interceptor';

const session = (accessToken: string) => ({ userId: 'a23c7ab3-7f95-47a5-8138-a7547e730430', role: 'Buyer', accessToken, tokenType: 'Bearer', expiresIn: 900 });
Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, _options: unknown, callback: () => unknown) => callback() } });

describe('session interceptor', () => {
  it('coordinates 401 refresh for concurrent reads without replaying mutations', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting()] });
    const auth = TestBed.inject(AuthService), http = TestBed.inject(HttpClient), backend = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    const login = auth.loginBuyerSession({ email: 'synthetic@example.invalid', password: 'synthetic' });
    await Promise.resolve();
    backend.expectOne(urls.resolve('auth/logout')).flush(null, { status: 204, statusText: 'No Content' });
    await new Promise(resolve => setTimeout(resolve, 0));
    backend.expectOne(urls.resolve('auth/login')).flush(session('first'));
    expect(await login).toBe(true);
    http.get(urls.resolve('items/1')).subscribe(); http.get(urls.resolve('items/2')).subscribe();
    const one = backend.expectOne(urls.resolve('items/1')), two = backend.expectOne(urls.resolve('items/2'));
    expect(one.request.headers.get('Authorization')).toBe('Bearer first');
    one.flush({}, { status: 401, statusText: 'Unauthorized' }); two.flush({}, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    const refresh = backend.expectOne(urls.resolve('auth/refresh'));
    expect(refresh.request.withCredentials).toBe(true);
    expect(refresh.request.headers.has('Authorization')).toBe(false);
    refresh.flush(session('second'));
    await new Promise(resolve => setTimeout(resolve, 0));
    const retriedOne = backend.expectOne(urls.resolve('items/1')), retriedTwo = backend.expectOne(urls.resolve('items/2'));
    expect(retriedOne.request.headers.get('Authorization')).toBe('Bearer second');
    retriedOne.flush({}); retriedTwo.flush({});
    http.get('https://external.example/api/items').subscribe();
    const external = backend.expectOne('https://external.example/api/items');
    expect(external.request.headers.has('Authorization')).toBe(false); external.flush({});
    http.post(urls.resolve('items'), {}).subscribe({ error: () => {} });
    backend.expectOne(urls.resolve('items')).flush({}, { status: 401, statusText: 'Unauthorized' });
    backend.expectNone(urls.resolve('auth/refresh'));
    backend.expectNone(urls.resolve('items'));
    expect(auth.session().status).toBe('invalidated');
    backend.verify();
  });
  it('revalidates only the unchanged current session and invalidates a revoked one', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting()] });
    const auth = TestBed.inject(AuthService), backend = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    const login = auth.loginBuyerSession({ email: 'synthetic@example.invalid', password: 'synthetic' });
    await Promise.resolve(); backend.expectOne(urls.resolve('auth/logout')).flush(null, { status: 204, statusText: 'No Content' });
    await new Promise(resolve => setTimeout(resolve, 0)); backend.expectOne(urls.resolve('auth/login')).flush(session('first')); await login;
    const version = auth.sessionVersion();
    auth.revalidateCurrentSession(version - 1); backend.expectNone(urls.resolve('buyer/profile'));
    auth.revalidateCurrentSession(version); backend.expectOne(urls.resolve('buyer/profile')).flush({});
    expect(auth.isBuyerSignedIn()).toBe(true);
    auth.revalidateCurrentSession(version); backend.expectOne(urls.resolve('buyer/profile')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await new Promise(resolve => setTimeout(resolve, 0));
    backend.expectOne(urls.resolve('auth/refresh')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(auth.session().status).toBe('invalidated'); backend.verify();
  });

  it.each([false, true])('never replays an old read with a new account token (expired=%s)', async expired => {
    let version = 1;
    let completeRefresh!: (value: boolean) => void;
    const pending = new Promise<boolean>(resolve => completeRefresh = resolve);
    const fakeAuth = { session: () => ({ status: 'authenticated', expiresAt: expired ? Date.now() - 1 : Date.now() + 60000 }), sessionVersion: () => version, refresh: () => pending };
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: fakeAuth }] });
    const http = TestBed.inject(HttpClient), backend = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl), token = TestBed.inject(ApiAccessToken);
    token.set('old-token'); let failed = false;
    http.get(urls.resolve('private')).subscribe({ error: () => failed = true });
    if (!expired) backend.expectOne(urls.resolve('private')).flush({}, { status: 401, statusText: 'Unauthorized' });
    version++; token.set('new-account-token'); completeRefresh(true);
    await new Promise(resolve => setTimeout(resolve, 0));
    backend.expectNone(urls.resolve('private')); expect(failed).toBe(true); backend.verify();
  });

});
