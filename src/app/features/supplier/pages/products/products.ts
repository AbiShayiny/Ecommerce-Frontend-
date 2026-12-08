import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupplierProductsApi, SupplierProductPage, productStatus, moderationStatus } from '../../../../core/api/supplier-products-api';
import { AuthService } from '../../../../core/services/auth.service';
@Component({ selector: 'app-supplier-products', standalone: true, imports: [RouterLink, DecimalPipe, FormsModule], templateUrl: './products.html', styleUrl: './products.scss' })
export class SupplierProductsComponent {
  private readonly api = inject(SupplierProductsApi); private readonly auth = inject(AuthService); private readonly destroy = inject(DestroyRef); private generation = 0; private request = 0;
  protected readonly page = signal<SupplierProductPage | null>(null); protected readonly loading = signal(false); protected readonly error = signal('');
  protected categoryId = ''; protected minPrice = ''; protected maxPrice = ''; protected createdFrom = ''; protected createdTo = ''; protected search = ''; protected sort = 'newest'; protected availability = 'all'; protected status = ''; protected moderation = '';
  protected readonly productStatus = productStatus; protected readonly moderationStatus = moderationStatus;
  constructor() { effect(() => { this.auth.sessionVersion(); const allowed = this.auth.isApprovedSupplier(); this.generation++; this.request++; this.page.set(null); this.error.set(''); this.loading.set(false); this.categoryId = ''; this.minPrice = ''; this.maxPrice = ''; this.createdFrom = ''; this.createdTo = ''; this.search = ''; this.sort = 'newest'; this.availability = 'all'; this.status = ''; this.moderation = ''; if (allowed) untracked(() => this.load(1)); }); this.destroy.onDestroy(() => this.generation++); }
  protected load(page: number): void { if (!this.auth.isApprovedSupplier() || page < 1) return; const generation = this.generation, version = this.auth.sessionVersion(), request = ++this.request; this.loading.set(true); this.error.set(''); this.page.set(null); this.api.list({ page, pageSize: 20, categoryId: this.categoryId, minPrice: this.minPrice, maxPrice: this.maxPrice, createdFrom: this.createdFrom, createdTo: this.createdTo, search: this.search.trim(), sort: this.sort, availability: this.availability, status: this.status, moderationStatus: this.moderation }).subscribe({ next: value => { if (!this.valid(generation, version, request)) return; this.loading.set(false); if (!value || !Array.isArray(value.items) || !Number.isInteger(value.page) || !Number.isInteger(value.totalPages)) { this.error.set('The product list could not be verified.'); return; } this.page.set(value); }, error: () => { if (this.valid(generation, version, request)) { this.loading.set(false); this.error.set('Products could not be loaded. Please retry.'); } } }); }
  private valid(g: number, v: number, r: number): boolean { return !this.destroy.destroyed && g === this.generation && v === this.auth.sessionVersion() && r === this.request && this.auth.isApprovedSupplier(); }
}

