import { provideHttpClient, withInterceptors, HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from './api-auth.interceptor';
import { ApiUrl } from './api-url';
import { normalizeApiError } from './api-error';
import { PublicCategoriesService } from './public-categories.service';
import { AuthService } from '../services/auth.service';

describe('API foundation', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let urls: ApiUrl;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting()] });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    urls = TestBed.inject(ApiUrl);
  });
  afterEach(() => backend.verify());

  it('normalizes API paths and rejects external and escaping URLs', () => {
    expect(urls.resolve('/api/categories')).toBe(urls.resolve('categories'));
    expect(urls.resolve('categories?name=a%20b')).toContain('name=a%20b');
    expect(() => urls.resolve('https://evil.example/api/categories')).toThrow();
    expect(() => urls.resolve('../admin')).toThrow();
    expect(() => urls.resolve('//evil.example/api')).toThrow();
    expect(() => urls.resolve('items%2f..%2fadmin')).toThrow();
    expect(urls.isApiUrl(urls.resolve('categories').replace('/categories', '/%2fother'))).toBe(false);
  });
  it('attaches only real transport tokens to API requests and preserves authorization', () => {
    TestBed.inject(ApiAccessToken).set('test-token');
    http.get(urls.resolve('categories')).subscribe();
    const authorized = backend.expectOne(urls.resolve('categories'));
    expect(authorized.request.headers.has('Authorization')).toBe(false);
    authorized.flush({});
    http.get('https://other.example/api/categories').subscribe();
    const external = backend.expectOne('https://other.example/api/categories');
    expect(external.request.headers.has('Authorization')).toBe(false);
    expect(external.request.withCredentials).toBe(false);
    external.flush({});
    http.get(urls.resolve('categories'), { headers: { Authorization: 'Custom' } }).subscribe();
    const custom = backend.expectOne(urls.resolve('categories'));
    expect(custom.request.headers.get('Authorization')).toBe('Custom');
    custom.flush({});
  });
  it('supports methods, query, JSON, multipart, blob and empty responses without retries', () => {
    const url = urls.resolve('items');
    http.get(url, { params: new HttpParams().set('q', 'a & b'), responseType: 'blob' }).subscribe();
    const get = backend.expectOne(r => r.method === 'GET' && r.params.get('q') === 'a & b');
    get.flush(new Blob(['image']));
    const form = new FormData(); form.append('file', new Blob(['x']));
    http.post(url, form).subscribe();
    const post = backend.expectOne(url); expect(post.request.headers.has('Content-Type')).toBe(false); post.flush({});
    http.put(url, { name: 'x' }).subscribe();
    const put = backend.expectOne(url); expect(put.request.body).toEqual({ name: 'x' }); put.flush({});
    http.patch(url, {}).subscribe(); backend.expectOne(url).flush({});
    http.delete(url).subscribe(); backend.expectOne(url).flush(null, { status: 204, statusText: 'No Content' });
  });
  it('normalizes safe validation and status information without server details', () => {
    const e = normalizeApiError(new HttpErrorResponse({ status: 400, error: { errors: { Name: ['Required'] }, detail: 'secret trace' } }));
    expect(e.validationErrors['Name']).toEqual(['Required']);
    expect(JSON.stringify(e)).not.toContain('secret trace');
    for (const status of [0, 401, 403, 404, 409, 413, 415, 429, 500, 502, 503, 504]) expect(normalizeApiError(new HttpErrorResponse({ status })).status).toBe(status);
  });
  it('handles public categories, empty results, malformed data and HTTP failures', () => {
    const service = TestBed.inject(PublicCategoriesService);
    let result: unknown;
    service.list().subscribe(v => result = v);
    backend.expectOne(urls.resolve('categories')).flush([]); expect(result).toEqual([]);
    service.list().subscribe(v => result = v);
    backend.expectOne(urls.resolve('categories')).flush([{ id: 1, code: 'A', name: 'A', description: null, parentId: null, parentCategoryId: null, isActive: true }]); expect(result).toHaveLength(1);
    let failed = false;
    service.list().subscribe({ error: () => failed = true }); backend.expectOne(urls.resolve('categories')).flush({}); expect(failed).toBe(true);
    failed = false;
    service.list().subscribe({ error: () => failed = true }); backend.expectOne(urls.resolve('categories')).flush([{ id: 1, code: 'A', name: 'A', isActive: true }]); expect(failed).toBe(true);
    failed = false;
    service.list().subscribe({ error: () => failed = true }); backend.expectOne(urls.resolve('categories')).flush({}, { status: 503, statusText: 'Unavailable' }); expect(failed).toBe(true);
    failed = false;
    service.list().subscribe({ error: () => failed = true }); backend.expectOne(urls.resolve('categories')).error(new ProgressEvent('error')); expect(failed).toBe(true);
  });
  it('loads public categories without refreshing an expired authenticated session', () => {
    const auth = TestBed.inject(AuthService);
    const refresh = vi.spyOn(auth, 'refresh');
    vi.spyOn(auth, 'session').mockReturnValue({ status: 'authenticated', role: 'Buyer', userId: 'buyer', expiresAt: 1 });
    TestBed.inject(ApiAccessToken).set('expired-token');
    TestBed.inject(PublicCategoriesService).list().subscribe();
    const request = backend.expectOne(urls.resolve('categories'));
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush([]);
    expect(refresh).not.toHaveBeenCalled();
  });
  it('never retries failed mutations and clears the in-memory token', () => {
    const token = TestBed.inject(ApiAccessToken);
    token.set('real-token'); token.set(null);
    let failure: unknown;
    http.post(urls.resolve('items'), {}).subscribe({ error: e => failure = e });
    const request = backend.expectOne(urls.resolve('items'));
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({}, { status: 503, statusText: 'Unavailable' });
    expect((failure as HttpErrorResponse).status).toBe(503);
    backend.expectNone(urls.resolve('items'));
  });
  it('does not turn a simulated admin login into backend authorization', () => {
    TestBed.inject(AuthService).loginAdmin('admin@example.test', 'ignored');
    http.get(urls.resolve('categories')).subscribe();
    const request = backend.expectOne(urls.resolve('categories'));
    expect(request.request.headers.has('Authorization')).toBe(false);
    expect(request.request.withCredentials).toBe(false);
    request.flush([]);
  });
});
