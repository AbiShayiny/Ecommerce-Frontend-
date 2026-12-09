import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminProfile, AdminProfileApi } from '../../../../core/api/admin-profile-api';
import { AuthService } from '../../../../core/services/auth.service';
@Component({ selector: 'app-admin-profile', standalone: true, imports: [FormsModule], template: `
  <div class="page"><h1>Admin profile</h1>
    @if (loading()) { <p role="status">Loading profile...</p> }
    @if (loadError()) { <p role="alert">{{ loadError() }} <button type="button" (click)="load()">Retry</button></p> }
    @if (profile(); as data) { <section class="card panel"><p>Email: {{ data.email || 'Unavailable' }}</p><p>Role: {{ data.role }}</p><p>Phone: {{ data.phoneNumber || 'Not set' }}</p>
      <form (ngSubmit)="prepare('update')"><label for="phone">Phone number</label><input id="phone" name="phone" type="tel" maxlength="32" [ngModel]="phone()" (ngModelChange)="phone.set($event)" /><div><button type="submit" [disabled]="saving()">Update phone</button> <button type="button" [disabled]="saving() || !data.phoneNumber" (click)="prepare('remove')">Remove phone</button></div></form>
    </section> }
    @if (message()) { <p role="status">{{ message() }}</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (decision(); as action) { <section class="card panel" role="dialog" aria-modal="true" aria-labelledby="profile-confirm"><strong id="profile-confirm">{{ action === 'remove' ? 'Remove the phone number?' : 'Save the phone number?' }}</strong><div><button type="button" [disabled]="saving()" (click)="save()">{{ saving() ? 'Saving...' : 'Confirm' }}</button> <button type="button" [disabled]="saving()" (click)="decision.set(null)">Cancel</button></div></section> }
  </div>`, styles: ['.page { display: grid; gap: 1rem; } .panel { padding: 1.25rem; display: grid; gap: .75rem; max-width: 36rem; } form { display: grid; gap: .75rem; } input { padding: .6rem; }'] })
export class AdminProfileComponent {
  private readonly api = inject(AdminProfileApi); private readonly auth = inject(AuthService); private readonly destroy = inject(DestroyRef);
  private readVersion = 0; private writeVersion = 0; private effectVersion = -1; private profileVersion = -1; private confirmationVersion = -1;
  protected readonly profile = signal<AdminProfile | null>(null); protected readonly loading = signal(false); protected readonly loadError = signal('');
  protected readonly phone = signal(''); protected readonly saving = signal(false); protected readonly decision = signal<'update' | 'remove' | null>(null); protected readonly error = signal(''); protected readonly message = signal('');
  constructor() { effect(() => { const session = this.auth.session(); const version = this.auth.sessionVersion(); if (session.status === 'authenticated' && session.role === 'Admin' && version === this.effectVersion) return; this.effectVersion = session.status === 'authenticated' && session.role === 'Admin' ? version : -1; this.profileVersion = this.confirmationVersion = -1; this.readVersion++; this.writeVersion++; this.profile.set(null); this.phone.set(''); this.loading.set(false); this.saving.set(false); this.decision.set(null); this.error.set(''); this.message.set(''); this.loadError.set(''); if (session.status === 'authenticated' && session.role === 'Admin') untracked(() => this.load()); }); this.destroy.onDestroy(() => { this.readVersion++; this.writeVersion++; }); }
  private valid(version: number): boolean { return !this.destroy.destroyed && version === this.auth.sessionVersion() && this.auth.isAdminSignedIn(); }
  private matches(value: AdminProfile): boolean { const session = this.auth.session(); return session.status === 'authenticated' && session.role === 'Admin' && value?.userId === session.userId && value.role === 'Admin' && value.isActive === true && (value.phoneNumber === null || typeof value.phoneNumber === 'string') && (value.email === null || typeof value.email === 'string'); }
  protected load(): void {
    if (!this.auth.isAdminSignedIn()) return; const request = ++this.readVersion, session = this.auth.sessionVersion(); this.loading.set(true); this.loadError.set(''); this.profile.set(null); this.profileVersion = this.confirmationVersion = -1; this.decision.set(null);
    this.api.get().subscribe({ next: value => { if (request !== this.readVersion || !this.valid(session)) return; this.loading.set(false); if (!this.matches(value)) { this.loadError.set('The profile response could not be verified.'); return; } this.profileVersion = session; this.profile.set(value); this.phone.set(value.phoneNumber ?? ''); }, error: error => { if (request === this.readVersion && this.valid(session)) { this.loading.set(false); this.loadError.set(this.errorMessage(error)); } } });
  }
  protected prepare(action: 'update' | 'remove'): void {
    if (!this.profile() || this.profileVersion !== this.auth.sessionVersion() || this.saving() || !this.auth.isAdminSignedIn()) return;
    const phone = this.phone().trim(); if (action === 'update' && (!phone || phone.length > 32)) { this.error.set('Enter a phone number of up to 32 characters. Use Remove phone to clear it.'); return; }
    this.error.set(''); this.message.set(''); this.confirmationVersion = this.profileVersion; this.decision.set(action);
  }
  protected save(): void {
    const action = this.decision(), phone = this.phone().trim(); if (!action || !this.profile() || this.profileVersion !== this.auth.sessionVersion() || this.confirmationVersion !== this.auth.sessionVersion() || this.saving() || !this.auth.isAdminSignedIn()) return;
    if (action === 'update' && (!phone || phone.length > 32)) { this.error.set('Enter a phone number of up to 32 characters.'); return; }
    const request = ++this.writeVersion, session = this.auth.sessionVersion(); this.saving.set(true); this.error.set('');
    this.api.update(action === 'remove' ? null : phone).subscribe({ next: value => { if (request !== this.writeVersion || !this.valid(session)) return; this.saving.set(false); this.decision.set(null); if (!this.matches(value)) { this.error.set('The update response could not be verified. Reload your profile.'); return; } this.message.set('Phone number updated.'); this.load(); }, error: error => { if (request === this.writeVersion && this.valid(session)) { this.saving.set(false); this.decision.set(null); this.error.set(this.errorMessage(error)); } } });
  }
  private errorMessage(error: unknown): string { if (error instanceof HttpErrorResponse) { if (error.status === 401) return 'Your session has expired. Please sign in again.'; if (error.status === 403) return 'You are not authorized to access this profile.'; if (error.status === 400) return 'The phone number was rejected. Check its format.'; if (error.status === 409) return 'The profile changed. Reload before trying again.'; } return 'The request could not be completed. For an update, reload before trying again.'; }
}
