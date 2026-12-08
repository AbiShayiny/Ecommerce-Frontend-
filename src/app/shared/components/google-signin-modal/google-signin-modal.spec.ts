import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthenticationApi } from '../../../core/api/authentication-api';
import { AuthService } from '../../../core/services/auth.service';
import { BuyerRegistrationComponent } from './buyer-registration';
import { GoogleSignInModalComponent } from './google-signin-modal';

describe('Buyer account dialog', () => {
  let auth: AuthService;
  let registration: Subject<any>;
  beforeEach(() => {
    registration = new Subject<any>();
    TestBed.configureTestingModule({ imports: [GoogleSignInModalComponent], providers: [provideRouter([]), { provide: AuthenticationApi, useValue: { registerBuyer: vi.fn(() => registration) } }] });
    auth = TestBed.inject(AuthService);
  });
  it('opens registration first and switches between registration and password sign in', () => {
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent); fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#google-signin-title')?.textContent).toContain('Create Buyer Account');
    expect(el.textContent).toContain('Already have an account?');
    expect(el.querySelector('#buyer-email')).toBeNull();
    (el.querySelector('.switch-mode button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(el.querySelector('#google-signin-title')?.textContent).toContain('Sign In');
    expect(el.querySelector('#buyer-email')).toBeTruthy();
    (el.querySelector('.modal-note button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(el.querySelector('app-buyer-registration')).toBeTruthy();
  });
  it('moves to sign in after successful registration without authenticating', () => {
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent); fixture.detectChanges();
    const child = fixture.debugElement.query(By.directive(BuyerRegistrationComponent)).componentInstance as any;
    child.form = { fullName: 'Synthetic Buyer', email: 'buyer@example.invalid', mobileNumber: '+94112345678', password: 'synthetic-password', confirmPassword: 'synthetic-password', address: 'Example', district: 'Example' };
    child.submit();
    registration.next({ userId: 'a23c7ab3-7f95-47a5-8138-a7547e730430', role: 'Buyer' }); registration.complete(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#buyer-email')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Account created');
    expect(auth.isBuyerSignedIn()).toBe(false);
  });
  it('closes for guest browsing and reopens on registration', () => {
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent); fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Continue browsing as Guest');
    (el.querySelector('.switch-mode button') as HTMLButtonElement).click(); fixture.detectChanges();
    (el.querySelector('.close-btn') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(auth.googleModalOpen()).toBe(false);
    expect(auth.isBuyerSignedIn()).toBe(false);
    auth.openGoogleSignIn(); fixture.detectChanges();
    expect(el.querySelector('app-buyer-registration')).toBeTruthy();
  });
  it('does not create a simulated Google session', () => {
    auth.openGoogleSignIn(); auth.signInBuyerWithGoogle('synthetic@example.invalid', 'Synthetic');
    expect(auth.isBuyerSignedIn()).toBe(false);
    expect(auth.googleModalOpen()).toBe(true);
  });
  it('shows disabled social options after the sign-in form only', () => {
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent); fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.social-button')).toBeNull();
    expect(el.querySelector('.auth-divider')).toBeNull();
    expect(el.querySelector('#social-unavailable')).toBeNull();
    const card = el.querySelector('.modal-card') as HTMLElement;
    card.scrollTop = 120;
    (el.querySelector('.switch-mode button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(card.scrollTop).toBe(0);
    expect(el.querySelector('#buyer-email')).toBeTruthy();
    const controls = Array.from(el.querySelectorAll('.modal-header h2, #buyer-email, #buyer-password, .forgot-button, .primary-button, .auth-divider, .social-button, .modal-note button'));
    expect(controls.map(control => control.classList.contains('social-button') ? control.textContent?.trim() : control.id || control.className)).toEqual([
      'google-signin-title', 'buyer-email', 'buyer-password', 'text-button forgot-button', 'primary-button', 'auth-divider', 'Continue with Google', 'Continue with Facebook', 'text-button',
    ]);
    for (const button of Array.from(el.querySelectorAll<HTMLButtonElement>('.social-button'))) {
      expect(button.disabled).toBe(true);
      expect(button.querySelector('svg')).toBeTruthy();
      expect(button.getAttribute('aria-describedby')).toBe('social-unavailable');
      button.click();
      expect(auth.isBuyerSignedIn()).toBe(false);
    }
    expect(el.querySelector('#social-unavailable')?.textContent).toContain('currently unavailable');
    card.scrollTop = 120;
    (el.querySelector('.modal-note button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(card.scrollTop).toBe(0);
    expect(el.querySelector('.social-button')).toBeNull();
  });
});
