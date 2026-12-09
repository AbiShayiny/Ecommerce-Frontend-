import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminUserPage, AdminUserRecord, AdminUsersApi } from '../../../../core/api/admin-users-api';
import { AuthService } from '../../../../core/services/auth.service';

@Component({ selector: 'app-admin-users', standalone: true, imports: [FormsModule], templateUrl: './users.html', styleUrl: './users.scss' })
export class AdminUsersComponent {
  private readonly api = inject(AdminUsersApi);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private listVersion = 0;
  private detailVersion = 0;
  private mutationVersion = 0; private effectVersion = -1; private dataVersion = -1; private confirmationVersion = -1;
  protected readonly search = signal('');
  protected readonly role = signal('');
  protected readonly status = signal('');
  protected readonly page = signal(1);
  protected readonly result = signal<AdminUserPage | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly detail = signal<AdminUserRecord | null>(null);
  protected readonly detailTarget = signal<AdminUserRecord | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal('');
  protected readonly pending = signal<AdminUserRecord | null>(null);
  protected readonly reason = signal('');
  protected readonly saving = signal(false);
  protected readonly mutationError = signal('');
  protected readonly success = signal('');
  constructor() {
    effect(() => {
      const session = this.auth.session(); const version = this.auth.sessionVersion();
      if (session.status === 'authenticated' && session.role === 'Admin' && version === this.effectVersion) return;
      this.effectVersion = session.status === 'authenticated' && session.role === 'Admin' ? version : -1; this.dataVersion = this.confirmationVersion = -1;
      this.listVersion++; this.detailVersion++; this.mutationVersion++;
      this.result.set(null); this.detail.set(null); this.detailTarget.set(null); this.pending.set(null);
      this.error.set(''); this.detailError.set(''); this.mutationError.set(''); this.success.set('');
      this.loading.set(false); this.detailLoading.set(false); this.saving.set(false);
      if (session.status === 'authenticated' && session.role === 'Admin') untracked(() => this.load());
    });
    this.destroy.onDestroy(() => { this.listVersion++; this.detailVersion++; this.mutationVersion++; });
  }
  private valid(version: number): boolean { return !this.destroy.destroyed && version === this.auth.sessionVersion() && this.auth.isAdminSignedIn(); }
  protected load(): void {
    if (!this.auth.isAdminSignedIn()) return;
    const request = ++this.listVersion, session = this.auth.sessionVersion();
    this.loading.set(true); this.dataVersion = this.confirmationVersion = -1; this.pending.set(null); this.error.set(''); this.result.set(null);
    this.api.list({ search: this.search(), role: this.role(), isActive: this.status(), page: this.page(), pageSize: 25 }).subscribe({
      next: result => { if (request === this.listVersion && this.valid(session)) { this.dataVersion = session; this.result.set(result); this.loading.set(false); } },
      error: error => { if (request === this.listVersion && this.valid(session)) { this.loading.set(false); this.error.set(this.message(error)); } },
    });
  }
  protected filter(): void { this.page.set(1); this.detail.set(null); this.detailTarget.set(null); this.detailVersion++; this.detailLoading.set(false); this.detailError.set(''); this.load(); }
  protected go(page: number): void { this.page.set(page); this.load(); }
  protected view(user: AdminUserRecord): void {
    if (!this.auth.isAdminSignedIn() || this.dataVersion !== this.auth.sessionVersion()) return;
    this.detailTarget.set(user);
    const request = ++this.detailVersion, session = this.auth.sessionVersion();
    this.detail.set(null); this.detailError.set(''); this.detailLoading.set(true);
    this.api.detail(user.userId).subscribe({
      next: value => { if (request === this.detailVersion && this.valid(session)) { this.detail.set(value); this.detailLoading.set(false); } },
      error: error => { if (request === this.detailVersion && this.valid(session)) { this.detailLoading.set(false); this.detailError.set(this.message(error)); } },
    });
  }
  protected confirm(user: AdminUserRecord): void { if (!this.auth.isAdminSignedIn() || this.dataVersion !== this.auth.sessionVersion() || !this.result()?.items.includes(user) || this.saving()) return; this.confirmationVersion = this.dataVersion; this.pending.set(user); this.reason.set(''); this.mutationError.set(''); this.success.set(''); }
  protected submit(): void {
    const user = this.pending();
    if (!user || this.dataVersion !== this.auth.sessionVersion() || this.confirmationVersion !== this.auth.sessionVersion() || this.saving() || !this.auth.isAdminSignedIn()) return;
    const request = ++this.mutationVersion, session = this.auth.sessionVersion();
    this.saving.set(true); this.mutationError.set('');
    this.api.setStatus(user.userId, !user.isActive, user.isActive ? this.reason().trim() || undefined : undefined).subscribe({
      next: () => { if (request === this.mutationVersion && this.valid(session)) { this.saving.set(false); this.pending.set(null); this.detail.set(null); this.detailTarget.set(null); this.detailVersion++; this.success.set('Account status updated.'); this.load(); } },
      error: error => { if (request === this.mutationVersion && this.valid(session)) { this.saving.set(false); this.mutationError.set(this.message(error)); } },
    });
  }
  private message(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) return 'Your session has expired. Please sign in again.';
      if (error.status === 403) return 'You are not authorized to manage users.';
      if (error.status === 404) return 'This account is no longer available. Refresh the list.';
      if (error.status === 409) return 'The account changed. Refresh the list before trying again.';
      if (error.status === 400) return 'The request was rejected. Check your input.';
    }
    return 'Unable to complete the request. Please try again.';
  }
}
