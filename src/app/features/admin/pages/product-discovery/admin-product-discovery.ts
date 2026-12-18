import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AdminDiscoveryPage, AdminProductsApi } from '../../../../core/api/admin-products-api';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-admin-product-discovery',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `<main><h1>Product moderation discovery</h1>
    <label>Search <input [(ngModel)]="search" maxlength="100"></label>
    <label>Product state <select [(ngModel)]="productStatus"><option value="">All</option><option>Draft</option><option>Published</option><option>Deactivated</option></select></label>
    <label>Moderation state <select [(ngModel)]="moderationStatus"><option value="">All</option><option>Active</option><option>Suspended</option></select></label>
    <button type="button" (click)="load(1)">Apply filters</button>
    @if (loading()) { <p role="status">Loading products...</p> }
    @if (error()) { <p role="alert">Product discovery is unavailable. <button type="button" (click)="load(currentPage)">Retry</button></p> }
    @if (page(); as result) {
      @if (!result.items.length) { <p>No products match these filters.</p> }
      @else { <table><thead><tr><th>Product</th><th>Category</th><th>Supplier</th><th>Price</th><th>Stock</th><th>Product state</th><th>Moderation</th></tr></thead>
        <tbody>@for (item of result.items; track item.productId) { <tr><td>{{item.productName}}</td><td>{{item.categoryId}}</td><td>{{item.supplierId}}</td><td>{{item.price}}</td><td>{{item.stockQuantity}}</td><td>{{item.productStatus}}</td><td>{{item.moderationStatus}}</td></tr> }</tbody></table> }
      <button type="button" [disabled]="!result.hasPreviousPage" (click)="load(result.page - 1)">Previous</button>
      <span>Page {{result.page}} of {{result.totalPages}}</span>
      <button type="button" [disabled]="!result.hasNextPage" (click)="load(result.page + 1)">Next</button>
    }
    <a routerLink="/admin/products">Open product and image moderation</a>
  </main>`,
})
export class AdminProductDiscoveryComponent {
  private readonly api = inject(AdminProductsApi);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private requestId = 0;
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly page = signal<AdminDiscoveryPage | null>(null);
  search = ''; productStatus = ''; moderationStatus = ''; currentPage = 1;

  constructor() {
    let observed = this.auth.sessionVersion();
    effect(() => {
      const current = this.auth.sessionVersion();
      if (current !== observed || !this.auth.isAdminSignedIn()) {
        observed = current; this.requestId++; this.page.set(null); this.loading.set(false);
      }
    });
    this.load(1);
  }

  load(page: number): void {
    const id = ++this.requestId, session = this.auth.sessionVersion();
    this.currentPage = page; this.loading.set(true); this.error.set(false); this.page.set(null);
    this.api.discover(page, 25, { search: this.search.trim(), productStatus: this.productStatus,
      moderationStatus: this.moderationStatus }).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: result => {
        if (id !== this.requestId || session !== this.auth.sessionVersion() || !this.auth.isAdminSignedIn()) return;
        this.page.set(result); this.loading.set(false);
      },
      error: () => {
        if (id !== this.requestId || session !== this.auth.sessionVersion() || !this.auth.isAdminSignedIn()) return;
        this.loading.set(false); this.error.set(true);
      }
    });
  }
}
