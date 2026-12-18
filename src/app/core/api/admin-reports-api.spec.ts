import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiUrl } from './api-url';
import { AdminReportsApi } from './admin-reports-api';

describe('admin reports API transport', () => {
  let api: AdminReportsApi; let backend: HttpTestingController; let urls: ApiUrl;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AdminReportsApi); backend = TestBed.inject(HttpTestingController); urls = TestBed.inject(ApiUrl);
  });
  afterEach(() => backend.verify());

  it('requests the selected UTC range from the Admin reports endpoint', () => {
    api.get('2026-12-01T00:00:00.000Z', '2026-12-31T00:00:00.000Z').subscribe();
    const request = backend.expectOne(item => item.url === urls.resolve('admin/reports'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('fromUtc')).toBe('2026-12-01T00:00:00.000Z');
    expect(request.request.params.get('toUtc')).toBe('2026-12-31T00:00:00.000Z');
    request.flush({});
  });
});
