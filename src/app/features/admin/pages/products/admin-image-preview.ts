import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { AdminProductsApi } from '../../../../core/api/admin-products-api';
import { AuthService } from '../../../../core/services/auth.service';
@Component({ selector: 'app-admin-image-preview', standalone: true, template: `
  <div><button type="button" [disabled]="!authorized()" (click)="open()">Load private preview</button>
  @if (loading()) { <p role="status">Loading image...</p> }
  @if (error()) { <p role="alert">{{ error() }} <button type="button" (click)="open()">Retry</button></p> }
  @if (visibleUrl(); as image) { <img [src]="image" alt="Privately stored product image preview" /><button type="button" (click)="close()">Close preview</button> }</div>
`, styles: ['img { display: block; max-width: 100%; max-height: 25rem; object-fit: contain; }'] })
export class AdminImagePreviewComponent {
  readonly productId = input.required<number>(); readonly imageId = input.required<number>(); readonly authorityVersion = input<number | null>(null);
  private readonly api = inject(AdminProductsApi); private readonly auth = inject(AuthService); private readonly destroy = inject(DestroyRef);
  private request = 0; private subscription?: Subscription; private initialVersion = this.auth.sessionVersion(); private lastKey = '';
  protected readonly url = signal<string | null>(null); protected readonly loading = signal(false); protected readonly error = signal('');
  constructor() { effect(() => { const session = this.auth.session(); const key = `${this.productId()}/${this.imageId()}/${this.authorityVersion() ?? this.initialVersion}/${this.auth.sessionVersion()}/${session.status}`; if (key !== this.lastKey) { this.lastKey = key; untracked(() => this.close()); } }); this.destroy.onDestroy(() => this.close()); }
  protected authorized(): boolean { return this.auth.isAdminSignedIn() && (this.authorityVersion() ?? this.initialVersion) === this.auth.sessionVersion(); }
  protected visibleUrl(): string | null { return this.authorized() ? this.url() : null; }
  protected close(): void { this.request++; this.subscription?.unsubscribe(); this.subscription = undefined; const url = this.url(); this.url.set(null); if (url) URL.revokeObjectURL(url); this.loading.set(false); this.error.set(''); }
  protected open(): void {
    this.close(); if (!this.authorized()) return;
    const request = this.request, session = this.auth.sessionVersion(), product = this.productId(), image = this.imageId(); this.loading.set(true);
    const valid = () => !this.destroy.destroyed && request === this.request && session === this.auth.sessionVersion() && this.authorized() && product === this.productId() && image === this.imageId();
    this.subscription = this.api.preview(product, image).subscribe({ next: blob => { if (!valid()) return; this.loading.set(false); if (!(blob instanceof Blob) || !['image/jpeg', 'image/png'].includes(blob.type.toLowerCase()) || !blob.size || blob.size > 5 * 1024 * 1024) { this.error.set('The response is not a supported image.'); return; } this.url.set(URL.createObjectURL(blob)); }, error: error => { if (!valid()) return; this.loading.set(false); this.error.set(error instanceof HttpErrorResponse && error.status === 404 ? 'Image not found.' : error instanceof HttpErrorResponse && error.status === 403 ? 'You are not authorized to view this image.' : 'Image preview is unavailable.'); } });
  }
}
