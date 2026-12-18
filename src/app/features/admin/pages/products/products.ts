import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminImageStatus, AdminProductsApi, ImageModerationHistory, PendingProductImage, PendingProductImages } from '../../../../core/api/admin-products-api';
import { AuthService } from '../../../../core/services/auth.service';
import { AdminImagePreviewComponent } from './admin-image-preview';

type Decision = 'approve-image' | 'reject-image' | 'suspend-product' | 'reinstate-product';
@Component({ selector: 'app-admin-products', standalone: true, imports: [FormsModule, DatePipe, AdminImagePreviewComponent], templateUrl: './products.html', styleUrl: './products.scss' })
export class AdminProductsComponent {
  private readonly api = inject(AdminProductsApi); private readonly auth = inject(AuthService); private readonly destroy = inject(DestroyRef);
  private listVersion = 0; private mutationVersion = 0; private historyVersion = 0; private effectVersion = -1; protected dataVersion = -1; private selectionVersion = -1; private confirmationVersion = -1;
  protected readonly page = signal(1); protected readonly result = signal<PendingProductImages | null>(null);
  protected readonly search = signal(''); protected readonly status = signal<AdminImageStatus | 'All'>('Pending');
  protected readonly history = signal<ImageModerationHistory[] | null>(null); protected readonly historyLoading = signal(false); protected readonly historyError = signal('');
  protected readonly loading = signal(false); protected readonly listError = signal(''); protected readonly selected = signal<PendingProductImage | null>(null);
  protected readonly decision = signal<Decision | null>(null); protected readonly reason = signal(''); protected readonly saving = signal(false); protected readonly error = signal(''); protected readonly feedback = signal('');
  constructor() {
    effect(() => { const session = this.auth.session(); const version = this.auth.sessionVersion(); if (session.status === 'authenticated' && session.role === 'Admin' && version === this.effectVersion) return; this.effectVersion = session.status === 'authenticated' && session.role === 'Admin' ? version : -1; this.dataVersion = this.selectionVersion = this.confirmationVersion = -1; this.listVersion++; this.mutationVersion++; this.historyVersion++; this.history.set(null); this.historyLoading.set(false); this.historyError.set(''); this.result.set(null); this.selected.set(null); this.decision.set(null); this.reason.set(''); this.loading.set(false); this.saving.set(false); this.listError.set(''); this.error.set(''); this.feedback.set(''); if (session.status === 'authenticated' && session.role === 'Admin') untracked(() => this.load()); });
    this.destroy.onDestroy(() => { this.listVersion++; this.mutationVersion++; this.historyVersion++; });
  }
  private valid(version: number): boolean { return !this.destroy.destroyed && this.auth.sessionVersion() === version && this.auth.isAdminSignedIn(); }
  protected load(): void {
    if (!this.auth.isAdminSignedIn()) return;
    const request = ++this.listVersion, session = this.auth.sessionVersion(); this.historyVersion++; this.history.set(null); this.historyLoading.set(false); this.historyError.set(''); this.loading.set(true); this.dataVersion = this.selectionVersion = this.confirmationVersion = -1; this.selected.set(null); this.decision.set(null); this.listError.set(''); this.result.set(null);
    const selectedStatus = this.status();
    const status: AdminImageStatus | undefined = selectedStatus === 'All' ? undefined : selectedStatus;
    this.api.list(this.page(), 25, this.search(), status).subscribe({ next: data => { if (request === this.listVersion && this.valid(session)) { this.dataVersion = session; this.result.set(data); this.loading.set(false); } }, error: error => { if (request === this.listVersion && this.valid(session)) { this.loading.set(false); this.listError.set(this.errorMessage(error)); } } });
  }
  protected go(page: number): void { if (this.saving()) return; this.selected.set(null); this.decision.set(null); this.page.set(page); this.load(); }
  protected applyFilters(): void { if (this.saving()) return; this.page.set(1); this.load(); }
  protected inspect(item: PendingProductImage): void { if (this.saving() || !this.auth.isAdminSignedIn() || this.dataVersion !== this.auth.sessionVersion() || !this.result()?.items.includes(item)) return; this.historyVersion++; this.historyLoading.set(false); this.historyError.set(''); this.selectionVersion = this.dataVersion; this.selected.set(item); this.decision.set(null); this.history.set(null); this.error.set(''); this.feedback.set(''); }
  protected loadSelectedHistory(): void {
    const item = this.selected();
    if (!item || this.historyLoading() || !this.auth.isAdminSignedIn()) return;
    const session = this.auth.sessionVersion(), request = ++this.historyVersion;
    this.historyLoading.set(true); this.historyError.set(''); this.history.set(null);
    const current = () => request === this.historyVersion && this.valid(session) && this.selected()?.imageId === item.imageId && this.selected()?.productId === item.productId;
    this.api.history(item.imageId).subscribe({
      next: values => { if (!current()) return; this.historyLoading.set(false); if (!Array.isArray(values)) { this.historyError.set('Moderation history could not be verified.'); return; } this.history.set(values); },
      error: () => { if (!current()) return; this.historyLoading.set(false); this.historyError.set('Moderation history is unavailable.'); }
    });
  }
  protected confirm(action: Decision): void {
    const item = this.selected(); if (!item || this.selectionVersion !== this.auth.sessionVersion() || this.saving() || !this.auth.isAdminSignedIn()) return;
    if ((action === 'approve-image' || action === 'reject-image') && item.moderationStatus !== 'Pending') return;
    if (action === 'suspend-product' && item.productModerationStatus !== 'Active' || action === 'reinstate-product' && item.productModerationStatus !== 'Suspended') return;
    this.confirmationVersion = this.selectionVersion; this.decision.set(action); this.reason.set(''); this.error.set(''); this.feedback.set('');
  }
  protected submit(): void {
    const item = this.selected(), action = this.decision(), reason = this.reason().trim();
    if (!item || !action || this.selectionVersion !== this.auth.sessionVersion() || this.confirmationVersion !== this.auth.sessionVersion() || this.saving() || !this.auth.isAdminSignedIn()) return;
    if ((action === 'approve-image' || action === 'reject-image') && item.moderationStatus !== 'Pending' || action === 'suspend-product' && item.productModerationStatus !== 'Active' || action === 'reinstate-product' && item.productModerationStatus !== 'Suspended') return;
    if ((action === 'reject-image' || action === 'suspend-product') && (!reason || (action === 'reject-image' && reason.length > 1000))) { this.error.set('A reason is required; image rejection reasons must be at most 1000 characters.'); return; }
    const request = ++this.mutationVersion, session = this.auth.sessionVersion(); this.saving.set(true); this.error.set('');
    const call = action === 'approve-image' ? this.api.moderateImage(item.productId, item.imageId, 'Approved') : action === 'reject-image' ? this.api.moderateImage(item.productId, item.imageId, 'Rejected', reason) : this.api.moderateProduct(item.productId, action === 'suspend-product' ? 'Suspended' : 'Active', action === 'suspend-product' ? reason : undefined);
    call.subscribe({ next: () => { if (request === this.mutationVersion && this.valid(session)) { this.saving.set(false); this.decision.set(null); this.selected.set(null); this.history.set(null); this.feedback.set('Moderation decision saved.'); this.load(); } }, error: error => { if (request === this.mutationVersion && this.valid(session)) { this.saving.set(false); this.decision.set(null); this.error.set(this.errorMessage(error)); } } });
  }
  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) { if (error.status === 401) return 'Your session has expired. Please sign in again.'; if (error.status === 403) return 'You are not authorized to moderate products.'; if (error.status === 400) return 'The moderation request is invalid. Check your input.'; if (error.status === 404) return 'The product or image no longer exists. Refresh the queue.'; if (error.status === 409) return 'The current state conflicts with this decision. Refresh the queue.'; }
    return 'The request could not be completed; the outcome may be uncertain. Refresh the queue before another decision.';
  }
}
