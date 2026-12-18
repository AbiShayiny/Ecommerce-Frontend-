import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, take } from 'rxjs';
import { AuthenticationApi } from '../../core/api/authentication-api';
import { AuthService } from '../../core/services/auth.service';
import { NEW_PASSWORD_MAX_LENGTH, validPassword } from '../../core/services/registration-validation';
import { takeResetLink, validResetEmail } from './reset-link';
import { SYNTHETIC_PASSWORD_RESET } from './password-reset-synthetic-preparation';
import { DevelopmentPasswordResetIntegration } from '../../core/services/development-password-reset-integration';
import { environment } from '../../../environments/environment';

const PASSWORD_RESET_MIN_LENGTH = 15;

@Component({ selector: 'app-reset-password', standalone: true, imports: [FormsModule, RouterLink], styles: [`.reset-card{max-width:32rem;margin:3rem auto;padding:2rem}form{display:grid;gap:.75rem}input{padding:.7rem}button{padding:.7rem}`], template: `
  <main class="reset-card">
    <h1>Choose a new password</h1>
    @if (syntheticDevelopmentEnabled) { <section aria-label="Synthetic password reset confirmation development integration"><h2>Development-only reset flow</h2><p>Uses the mocked reset token for {{syntheticEmail}}; no account password is changed.</p><button type="button" [disabled]="loading()" (click)="runSyntheticConfirmation()">Confirm synthetic reset</button>@if(syntheticStatus()){<p role="status">{{syntheticStatus()}}</p>}</section> }
    @if (success()) { <p role="status">{{ synthetic ? 'Synthetic confirmation completed; no account password was changed.' : 'Your password was reset. Sign in again using your new password.' }}</p><a routerLink="/">Return to storefront</a> }
    @else if (!linkValid()) { <p role="alert">{{ error() || 'This reset link is invalid or incomplete. Request a new link.' }}</p><a routerLink="/forgot-password">Request a reset</a> }
    @else {
      @if (error()) { <p role="alert">{{ error() }}</p> }
      <form (ngSubmit)="submit()">
        <label for="new-password">New password</label>
        <input id="new-password" [type]="visible() ? 'text' : 'password'" name="newPassword" autocomplete="new-password" [(ngModel)]="newPassword" [minlength]="passwordMin" [maxlength]="passwordMax" required />
        <label for="confirm-password">Confirm new password</label>
        <input id="confirm-password" [type]="visible() ? 'text' : 'password'" name="confirmPassword" autocomplete="new-password" [(ngModel)]="confirmPassword" [minlength]="passwordMin" [maxlength]="passwordMax" required />
        <button type="button" (click)="visible.set(!visible())">{{ visible() ? 'Hide passwords' : 'Show passwords' }}</button>
        <p>Use {{ passwordMin }} to {{ passwordMax }} characters.</p>
        <button type="submit" [disabled]="loading() || uncertain()">{{ loading() ? 'Resetting...' : 'Reset password' }}</button>
      </form>
    }
  </main>
` })
export class ResetPasswordComponent {
  protected readonly passwordMin = PASSWORD_RESET_MIN_LENGTH;
  protected readonly passwordMax = NEW_PASSWORD_MAX_LENGTH;
  private readonly api = inject(AuthenticationApi);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly synthetic = inject(SYNTHETIC_PASSWORD_RESET, { optional: true });
  private readonly developmentReset = inject(DevelopmentPasswordResetIntegration);
  protected readonly syntheticDevelopmentEnabled = environment.syntheticBiddingPreparation;
  protected readonly syntheticEmail = 'buyer-api14@integration.test';
  protected readonly syntheticStatus = signal('');
  private destroyed = false;
  private email = '';
  private token = '';
  protected newPassword = '';
  protected confirmPassword = '';
  protected readonly visible = signal(false);
  protected readonly loading = signal(false);
  protected readonly success = signal(false);
  protected readonly uncertain = signal(false);
  protected readonly linkValid = signal(false);
  protected readonly error = signal('');
  constructor() {
    this.synthetic?.onInvalidated(() => {
      this.clearSecrets(); this.loading.set(false); this.success.set(false); this.linkValid.set(false); this.error.set('');
    });
    const params = this.route.snapshot.queryParamMap;
    const emailValues = params.getAll('email'), tokenValues = params.getAll('token');
    const link = takeResetLink() ?? (emailValues.length === 1 && tokenValues.length === 1 ? { email: emailValues[0], token: tokenValues[0] } : null);
    // Also scrub links reached through in-app navigation; the history service never records this route.
    if (typeof window !== 'undefined' && window.location.pathname === '/reset-password' && window.location.search) window.history.replaceState(window.history.state, '', window.location.pathname);
    if (params.keys.length) {
      this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        if (this.router.url.startsWith('/reset-password?')) void this.router.navigateByUrl('/reset-password', { replaceUrl: true });
      });
    }
    if (link && validResetEmail(link.email.trim()) && link.token.length <= 4096 && link.token.trim().length > 0) {
      this.email = link.email; this.token = link.token; this.linkValid.set(true);
    }
  }
  private clearSecrets(): void { this.email = ''; this.token = ''; this.newPassword = ''; this.confirmPassword = ''; }
  protected runSyntheticConfirmation(): void { if (this.loading() || !this.syntheticDevelopmentEnabled) return; this.syntheticStatus.set('Confirming synthetic reset...'); void this.developmentReset.confirm().then(message => this.syntheticStatus.set(message)); }
  ngOnDestroy(): void { this.destroyed = true; this.synthetic?.dispose(); this.clearSecrets(); }
  protected submit(): void {
    if (this.loading() || this.uncertain() || this.success() || !this.linkValid()) return;
    if (this.newPassword.length < this.passwordMin || !validPassword(this.newPassword) || !this.newPassword.trim() || this.newPassword !== this.confirmPassword) { this.error.set(`Passwords must match and contain ${this.passwordMin} to ${this.passwordMax} characters.`); return; }
    const version = this.auth.sessionVersion();
    const before = this.auth.session();
    this.loading.set(true); this.error.set('');
    if (this.synthetic) {
      void this.synthetic.confirm({ email: this.email, token: this.token, newPassword: this.newPassword, confirmPassword: this.confirmPassword }).then(status => {
        if (this.destroyed) return;
        this.loading.set(false); this.clearSecrets(); this.linkValid.set(false);
        if (status === 'stale') return;
        if (status === 'completed-synthetic') { this.success.set(true); return; }
        if (status === 'expired' || status === 'invalid') this.error.set('The synthetic reset link is invalid or expired.');
        else if (status === 'rejected') this.error.set('The synthetic confirmation was rejected.');
        else if (status === 'busy') this.error.set('A synthetic request is already in progress.');
        else this.error.set('Synthetic confirmation is unavailable.');
      });
      return;
    }
    this.api.confirmPasswordReset({ email: this.email, token: this.token, newPassword: this.newPassword, confirmPassword: this.confirmPassword }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.loading.set(false); this.newPassword = ''; this.confirmPassword = '';
        if (!response || response.message !== 'Password reset successfully. Please sign in again.') { this.clearSecrets(); this.uncertain.set(true); this.error.set('The outcome could not be confirmed. Request a new link before trying again.'); return; }
        this.clearSecrets(); this.linkValid.set(false); this.success.set(true);
        // The response does not identify the reset user. Revalidate the current session rather than logging out another account.
        if (before.status === 'authenticated' && this.auth.sessionVersion() === version) {
          this.auth.revalidateCurrentSession(version);
        }
      },
      error: error => {
        this.loading.set(false); this.newPassword = ''; this.confirmPassword = '';
        if (!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500) { this.uncertain.set(true); this.clearSecrets(); this.error.set('The outcome could not be confirmed. Request a new link before trying again.'); return; }
        this.error.set(error.status === 429 ? 'Too many requests. Please try again later.' : error.status === 400 ? 'The link may be invalid or expired, or the password was not accepted.' : 'The request could not be completed.');
      },
    });
  }
}
