import { ApiUrl } from './api-url';
// Exercise the application service rather than the local merge artifact above.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PublicProductsService as ApplicationPublicProductsService } from './public-products.service';

describe('public product transport', () => {
  it('sends supported filters and resolves product image URLs', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ApplicationPublicProductsService);
    const http = TestBed.inject(HttpTestingController);
    const urls = TestBed.inject(ApiUrl);
    service.list({ page: 2, search: 'phone' }).subscribe(page => {
      expect(page.items[0].imageUrl).toBe(urls.resolve('products/1/images/2'));
    });
    const request = http.expectOne(req => req.url === urls.resolve('products'));
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('search')).toBe('phone');
    request.flush({ items: [{ id: 1, imageUrl: 'products/1/images/2' }], page: 2, pageSize: 1, totalCount: 2, totalPages: 2 });
    http.verify();
  });
});
