import { Component, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ElementRef, viewChild } from '@angular/core';
import { BuyerRegistrationComponent } from './buyer-registration';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { loginError } from '../../../core/services/login-message';
import { safeReturnUrl } from '../../../core/guards/auth.guards';
import { DevelopmentGoogleIntegration } from '../../../core/services/development-google-integration';
import { environment } from '../../../../environments/environment';

@Component({ selector: 'app-google-signin-modal', standalone: true, imports: [FormsModule, BuyerRegistrationComponent], templateUrl: './google-signin-modal.html', styleUrl: './google-signin-modal.scss' })
export class GoogleSignInModalComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly modalCard = viewChild<ElementRef<HTMLElement>>('modalCard');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly loading = signal(false);
  protected readonly registering = signal(true);
  protected readonly registrationComplete = signal(false);
  protected readonly registrationBusy = signal(false);
  protected readonly error = signal('');
  protected readonly syntheticDevelopmentEnabled = environment.syntheticBiddingPreparation;
  protected readonly syntheticGoogleStatus = signal('');
  protected readonly googleConfigured = Boolean(environment.googleClientId);
  private readonly developmentGoogle = inject(DevelopmentGoogleIntegration);
  @HostListener('document:keydown.escape') protected onEscape(): void { if (this.auth.googleModalOpen() && !this.loading()) this.close(); }
  protected async signIn(): Promise<void> {
    if (this.loading()) return;
    if (!this.email().trim() || !this.password()) { this.error.set('Please enter your email and password.'); return; }
    this.loading.set(true); this.error.set('');
    try {
      const result = await this.auth.loginDetailed('Buyer', { email: this.email().trim(), password: this.password() });
      if (!result.ok) { this.error.set(loginError(result)); return; }
      if (!this.auth.isBuyerSignedIn()) { this.error.set('The session changed. Please sign in again.'); return; }
      this.password.set('');
      this.registering.set(true); this.registrationComplete.set(false); this.error.set('');
      this.auth.closeGoogleSignIn();
      const current = this.router.parseUrl(this.router.url);
      const target = safeReturnUrl(current.queryParams['returnUrl'] ?? '');
      if (target && !target.startsWith('/admin') && !target.startsWith('/supplier')) await this.router.navigateByUrl(target);
    } finally { this.loading.set(false); }
  }
  protected async signInWithGoogle(): Promise<void> {
    if (this.loading() || !this.googleConfigured) return;
    this.loading.set(true); this.error.set('');
    try {
      const result = await this.auth.loginWithGoogle();
      if (!result.ok) { this.error.set(loginError(result)); return; }
      if (!this.auth.isBuyerSignedIn()) { this.error.set('The session changed. Please sign in again.'); return; }
      this.auth.closeGoogleSignIn();
      this.registering.set(true); this.registrationComplete.set(false); this.error.set('');
      const current = this.router.parseUrl(this.router.url);
      const target = safeReturnUrl(current.queryParams['returnUrl'] ?? '');
      if (target && !target.startsWith('/admin') && !target.startsWith('/supplier')) await this.router.navigateByUrl(target);
    } finally { this.loading.set(false); }
  }
  protected forgotPassword(): void { if (!this.loading()) { this.close(); void this.router.navigateByUrl('/forgot-password'); } }
  protected prepareSyntheticGoogleChallenge(): void { if (this.loading() || !this.syntheticDevelopmentEnabled) return; this.syntheticGoogleStatus.set('Preparing synthetic Google challenge...'); void this.developmentGoogle.prepareChallenge().then(message => this.syntheticGoogleStatus.set(message)); }
  protected completeSyntheticGoogleSignIn(): void { if (this.loading() || !this.syntheticDevelopmentEnabled) return; this.syntheticGoogleStatus.set('Completing synthetic Google sign-in...'); void this.developmentGoogle.signIn().then(message => this.syntheticGoogleStatus.set(message)); }
  private resetScroll(): void { const card = this.modalCard()?.nativeElement; if (card) card.scrollTop = 0; }
  protected showRegistration(): void { if (!this.loading()) { this.error.set(''); this.registrationComplete.set(false); this.password.set(''); this.registering.set(true); this.resetScroll(); } }
  protected showSignIn(completed = false): void { if (!this.registrationBusy()) { this.error.set(''); this.registrationComplete.set(completed); this.registering.set(false); this.resetScroll(); } }
  protected close(): void { if (!this.loading() && !this.registrationBusy()) { this.password.set(''); this.error.set(''); this.registrationComplete.set(false); this.registering.set(true); this.syntheticGoogleStatus.set(''); this.developmentGoogle.clear(); if (typeof window !== 'undefined') window.google?.accounts.id.cancel(); this.auth.closeGoogleSignIn(); } }
}
