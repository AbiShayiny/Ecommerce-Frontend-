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
  private googleScript?: Promise<GoogleIdentityApi>;
  @HostListener('document:keydown.escape') protected onEscape(): void { if (this.auth.googleModalOpen() && !this.loading()) this.close(); }
  protected async signIn(): Promise<void> {
    if (this.loading()) return;
    if (!this.email().trim() || !this.password()) { this.error.set('Please enter your email and password.'); return; }
    this.loading.set(true); this.error.set('');
    try {
      const result = await this.auth.loginDetailed('Buyer', { email: this.email().trim(), password: this.password() });
      this.password.set('');
      if (!result.ok) { this.error.set(loginError(result)); return; }
      if (!this.auth.isBuyerSignedIn()) { this.error.set('The session changed. Please sign in again.'); return; }
      this.registering.set(true); this.registrationComplete.set(false); this.error.set('');
      this.auth.closeGoogleSignIn();
      const current = this.router.parseUrl(this.router.url);
      const target = safeReturnUrl(current.queryParams['returnUrl'] ?? '');
      if (target && !target.startsWith('/admin') && !target.startsWith('/supplier')) await this.router.navigateByUrl(target);
    } finally { this.loading.set(false); }
  }
  protected forgotPassword(): void { if (!this.loading()) { this.close(); void this.router.navigateByUrl('/forgot-password'); } }
  protected beginGoogleSignIn(): void {
    if (this.loading() || !this.googleConfigured) return;
    this.loading.set(true); this.error.set('');
    void this.auth.prepareGoogleChallenge()
      .then(challenge => this.loadGoogleIdentity().then(google => ({ challenge, google })))
      .then(({ challenge, google }) => {
        google.accounts.id.initialize({
          client_id: environment.googleClientId,
          nonce: challenge.nonce,
          callback: response => { void this.completeGoogleSignIn(response.credential); },
          auto_select: false,
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
        });
        google.accounts.id.prompt(notification => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            this.loading.set(false);
            this.error.set('Google sign-in is unavailable in this browser.');
          }
        });
      })
      .catch(() => {
        this.loading.set(false);
        this.error.set('Google sign-in is currently unavailable.');
      });
  }
  private loadGoogleIdentity(): Promise<GoogleIdentityApi> {
    if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.reject(new Error('Browser unavailable'));
    if (window.google) return Promise.resolve(window.google);
    if (this.googleScript) return this.googleScript;
    this.googleScript = new Promise<GoogleIdentityApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true; script.defer = true;
      script.onload = () => window.google ? resolve(window.google) : reject(new Error('Google Identity Services unavailable'));
      script.onerror = () => reject(new Error('Google Identity Services could not load'));
      document.head.appendChild(script);
    });
    return this.googleScript;
  }
  private async completeGoogleSignIn(credential: string): Promise<void> {
    if (!this.loading()) return;
    const result = await this.auth.completeGoogleSignIn(credential);
    if (!result.ok) {
      this.loading.set(false); this.error.set(loginError(result)); return;
    }
    this.loading.set(false);
    this.auth.closeGoogleSignIn();
    const current = this.router.parseUrl(this.router.url);
    const target = safeReturnUrl(current.queryParams['returnUrl'] ?? '');
    if (target && !target.startsWith('/admin') && !target.startsWith('/supplier')) await this.router.navigateByUrl(target);
  }
  protected prepareSyntheticGoogleChallenge(): void { if (this.loading() || !this.syntheticDevelopmentEnabled) return; this.syntheticGoogleStatus.set('Preparing synthetic Google challenge...'); void this.developmentGoogle.prepareChallenge().then(message => this.syntheticGoogleStatus.set(message)); }
  protected completeSyntheticGoogleSignIn(): void { if (this.loading() || !this.syntheticDevelopmentEnabled) return; this.syntheticGoogleStatus.set('Completing synthetic Google sign-in...'); void this.developmentGoogle.signIn().then(message => this.syntheticGoogleStatus.set(message)); }
  private resetScroll(): void { const card = this.modalCard()?.nativeElement; if (card) card.scrollTop = 0; }
  protected showRegistration(): void { if (!this.loading()) { this.error.set(''); this.registrationComplete.set(false); this.password.set(''); this.registering.set(true); this.resetScroll(); } }
  protected showSignIn(completed = false): void { if (!this.registrationBusy()) { this.error.set(''); this.registrationComplete.set(completed); this.registering.set(false); this.resetScroll(); } }
  protected close(): void { if (!this.loading() && !this.registrationBusy()) { this.password.set(''); this.error.set(''); this.registrationComplete.set(false); this.registering.set(true); this.syntheticGoogleStatus.set(''); this.developmentGoogle.clear(); if (typeof window !== 'undefined') window.google?.accounts.id.cancel(); this.auth.closeGoogleSignIn(); } }
}
