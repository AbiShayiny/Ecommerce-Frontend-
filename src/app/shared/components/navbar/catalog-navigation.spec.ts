import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../core/api/api-url';
import { ProductsComponent } from '../../../features/buyer/pages/products/products';
import { NavbarComponent } from './navbar';

@Component({ standalone: true, imports: [NavbarComponent, RouterOutlet], template: '<app-navbar /><router-outlet />' })
class HostComponent {}

describe('navbar catalogue navigation', () => {
  it('routes a submitted search into the public products query', async () => {
    TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideRouter([{ path: 'products', component: ProductsComponent }]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(HostComponent), router = TestBed.inject(Router), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl);
    fixture.detectChanges(); await fixture.whenStable();
    const field = fixture.nativeElement.querySelector('app-catalog-search-bar input') as HTMLInputElement;
    field.value = 'camera'; field.dispatchEvent(new Event('input')); fixture.detectChanges();
    fixture.nativeElement.querySelector('app-catalog-search-bar form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable(); fixture.detectChanges();
    expect(router.url).toBe('/products');
    http.expectOne(urls.resolve('categories')).flush([]);
    http.expectOne(urls.resolve('products/brands')).flush([]);
    const request = http.expectOne(req => req.url === urls.resolve('products'));
    expect(request.request.params.get('search')).toBe('camera');
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No products match');
    http.verify({ ignoreCancelled: true });
  });
});
