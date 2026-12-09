import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { AdminSuppliersApi } from '../../../../core/api/admin-suppliers-api';
import { AuthService } from '../../../../core/services/auth.service';

type DocumentType = 'NicFront' | 'NicBack';
@Component({
  selector: 'app-supplier-document-preview',
  standalone: true,
  template: `
    <section aria-labelledby="documents-title">
      <h3 id="documents-title">Identity documents</h3>
      <p>Preview the current NIC front or back. Individual scan and verification statuses are not available. The backend checks both documents again when approving.</p>
      <div class="document-actions">
        <button type="button" [disabled]="!authorized()" (click)="open('NicFront')">Preview NIC front</button>
        <button type="button" [disabled]="!authorized()" (click)="open('NicBack')">Preview NIC back</button>
      </div>
      @if (loading()) { <p role="status">Loading private document...</p> }
      @if (error()) { <p role="alert">{{ error() }} @if (selected(); as type) { <button type="button" (click)="open(type)">Retry</button> }</p> }
      @if (visibleUrl(); as src) {
        <div><p>{{ selected() === 'NicFront' ? 'NIC front' : 'NIC back' }}</p>
          <img [src]="src" [alt]="selected() === 'NicFront' ? 'Supplier NIC front' : 'Supplier NIC back'" />
        </div>
      }
      @if (selected()) { <button type="button" (click)="close()">Close preview</button> }
    </section>
  `,
  styles: [`section { border-top: 1px solid #eaeaea; padding-top: 1rem; } h3 { font-size: 1rem; } p { font-size: .875rem; } .document-actions { display: flex; flex-wrap: wrap; gap: .5rem; } img { display: block; max-width: 100%; max-height: 28rem; object-fit: contain; }`],
})
export class SupplierDocumentPreviewComponent {
  readonly supplierId = input.required<number>(); readonly authorityVersion = input<number | null>(null);
  private readonly api = inject(AdminSuppliersApi);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private subscription?: Subscription;
  private requestVersion = 0; private initialVersion = this.auth.sessionVersion(); private lastKey = '';
  protected readonly selected = signal<DocumentType | null>(null);
  protected readonly url = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  constructor() {
    effect(() => { const session = this.auth.session(); const key = `${this.supplierId()}/${this.authorityVersion() ?? this.initialVersion}/${this.auth.sessionVersion()}/${session.status}`; if (key !== this.lastKey) { this.lastKey = key; untracked(() => this.close()); } });
    this.destroy.onDestroy(() => this.close());
  }
  protected authorized(): boolean { return this.auth.isAdminSignedIn() && (this.authorityVersion() ?? this.initialVersion) === this.auth.sessionVersion(); }
  protected visibleUrl(): string | null { return this.authorized() ? this.url() : null; }
  protected close(): void {
    this.requestVersion++;
    this.subscription?.unsubscribe(); this.subscription = undefined;
    const previous = this.url();
    this.url.set(null); if (previous) URL.revokeObjectURL(previous);
    this.selected.set(null); this.loading.set(false); this.error.set('');
  }
  protected open(type: DocumentType): void {
    this.close();
    if (!this.authorized()) return;
    const supplier = this.supplierId(), session = this.auth.sessionVersion(), request = this.requestVersion;
    this.selected.set(type); this.loading.set(true);
    this.subscription = this.api.document(supplier, type).subscribe({
      next: blob => {
        if (!this.valid(request, session, supplier)) return;
        this.loading.set(false);
        if (!(blob instanceof Blob) || !['image/jpeg', 'image/png'].includes(blob.type.toLowerCase()) || blob.size === 0 || blob.size > 5 * 1024 * 1024) {
          this.error.set('The document response was not a supported image.'); return;
        }
        this.url.set(URL.createObjectURL(blob));
      },
      error: error => {
        if (!this.valid(request, session, supplier)) return;
        this.loading.set(false); this.error.set(this.errorMessage(error));
      },
    });
  }
  private valid(request: number, session: number, supplier: number): boolean {
    return !this.destroy.destroyed && request === this.requestVersion && supplier === this.supplierId() && session === this.auth.sessionVersion() && this.authorized();
  }
  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) return 'Your session has expired. Please sign in again.';
      if (error.status === 403) return 'You are not authorized to view this document.';
      if (error.status === 404) return 'The supplier or current document was not found.';
      if (error.status === 409) return 'The current document is not available for review.';
      if (error.status === 400) return 'The document request was invalid.';
    }
    return 'The document could not be verified or loaded. Please try again.';
  }
}
