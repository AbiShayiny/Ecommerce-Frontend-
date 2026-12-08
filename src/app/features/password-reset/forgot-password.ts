import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthenticationApi } from '../../core/api/authentication-api';
import { validResetEmail } from './reset-link';

@Component({ selector: 'app-forgot-password', standalone: true, imports: [FormsModule, RouterLink], styles: [`.reset-card{max-width:32rem;margin:3rem auto;padding:2rem}form{display:grid;gap:.75rem}input{padding:.7rem}button{padding:.7rem}`], template: `
  <main class="reset-card">
    <h1>Request a password reset</h1>
    @if (success()) { <p role="status">If an eligible account exists and email delivery is configured, reset instructions may be sent.</p><a routerLink="/">Return to storefront</a> }
    @else {
      @if (error()) { <p role="alert">{{ error() }}</p> }
      <form (ngSubmit)="submit()">
        <label for="reset-email">Email</label>
        <input id="reset-email" type="email" name="email" autocomplete="email" [(ngModel)]="email" maxlength="256" required />
        <button type="submit" [disabled]="loading()">{{ loading() ? 'Sending...' : 'Request reset' }}</button>
      </form>
      <a routerLink="/">Return to sign in</a>
    }
  </main>
` })
export class ForgotPasswordComponent {
  private readonly api = inject(AuthenticationApi);
  private readonly destroyRef = inject(DestroyRef);
  protected email = '';
  protected readonly loading = signal(false);
  protected readonly success = signal(false);
  protected readonly error = signal('');
  ngOnDestroy(): void { this.email = ''; }
  protected submit(): void {
    if (this.loading() || this.success()) return;
    const email = this.email.trim();
    if (!validResetEmail(email)) { this.error.set('Enter a valid email address.'); return; }
    this.loading.set(true); this.error.set('');
    this.api.requestPasswordReset(email).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.loading.set(false); this.email = '';
        if (!result || result.message !== 'If an eligible account exists, password reset instructions will be sent.') { this.error.set('The request could not be confirmed. Please try again later.'); return; }
        this.success.set(true);
      },
      error: error => {
        this.loading.set(false); this.email = '';
        this.error.set(error instanceof HttpErrorResponse && error.status === 429 ? 'Too many requests. Please try again later.' : error instanceof HttpErrorResponse && error.status === 400 ? 'Enter a valid email address.' : 'The request could not be completed. Please try again later.');
      },
    });
  }
}
