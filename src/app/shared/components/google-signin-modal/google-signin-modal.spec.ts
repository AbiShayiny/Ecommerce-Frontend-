import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { vi } from 'vitest';
import { AuthenticationApi } from '../../../core/api/authentication-api';
import { AuthService, COOKIE_OPERATION_MARKER } from '../../../core/services/auth.service';
import { GoogleIdentityCancelledError, GoogleIdentityService } from '../../../core/services/google-identity.service';
import { BuyerRegistrationComponent } from './buyer-registration';
import { GoogleSignInModalComponent } from './google-signin-modal';

describe('Buyer account dialog', () => {
  let auth: AuthService;
  let registration: Subject<any>;
  let api: { registerBuyer: ReturnType<typeof vi.fn>; logout: ReturnType<typeof vi.fn>; googleChallenge: ReturnType<typeof vi.fn>; googleSignIn: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    localStorage.removeItem(COOKIE_OPERATION_MARKER);
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, _options: unknown, callback: () => unknown) => callback() } });
    registration = new Subject<any>();
    api = { registerBuyer: vi.fn(() => registration), logout: vi.fn(() => of(undefined)), googleChallenge: vi.fn(() => of({ nonce: 'n'.repeat(43), expiresAtUtc: '2026-12-13T00:00:00Z' })), googleSignIn: vi.fn(() => of({ userId: 'a23c7ab3-7f95-47a5-8138-a7547e730430', role: 'Buyer', accessToken: 'test-token', tokenType: 'Bearer', expiresIn: 900 })) };
    TestBed.configureTestingModule({ imports: [GoogleSignInModalComponent], providers: [provideRouter([]), { provide: AuthenticationApi, useValue: api }] });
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
  it('shows the Google option after the sign-in form while keeping Facebook disabled', async () => {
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
    const google = el.querySelector<HTMLButtonElement>('.google-button')!;
    const facebook = el.querySelector<HTMLButtonElement>('.facebook-button')!;
    expect(google.disabled).toBe(true);
    expect(facebook.disabled).toBe(true);
    expect(google.querySelector('svg')).toBeTruthy();
    expect(google.getAttribute('aria-describedby')).toBe('social-unavailable');
    google.click();
    await Promise.resolve();
    fixture.detectChanges();
    expect(api.googleChallenge).not.toHaveBeenCalled();
    expect(el.querySelector('#social-unavailable')?.textContent).toContain('Facebook');
    card.scrollTop = 120;
    (el.querySelector('.modal-note button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(card.scrollTop).toBe(0);
    expect(el.querySelector('.social-button')).toBeNull();
  });

  it('runs the rendered Google button through the challenge and accepts one Buyer session', async () => {
    const callback = vi.fn();
    auth.openGoogleSignIn(callback);
    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    Object.defineProperty(fixture.componentInstance, 'googleConfigured', { value: true });
    const identity = vi.spyOn(TestBed.inject(GoogleIdentityService), 'signIn').mockResolvedValue('provider-token');
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.switch-mode button') as HTMLButtonElement).click(); fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.google-button') as HTMLButtonElement;
    button.click(); button.click();
    await fixture.whenStable(); fixture.detectChanges();
    expect(api.googleChallenge).toHaveBeenCalledOnce();
    expect(identity).toHaveBeenCalledWith('n'.repeat(43));
    expect(api.googleSignIn).toHaveBeenCalledOnce();
    expect(api.googleSignIn).toHaveBeenCalledWith('provider-token');
    expect(auth.isBuyerSignedIn()).toBe(true);
    expect(callback).toHaveBeenCalledOnce();
    expect(auth.googleModalOpen()).toBe(false);
  });

  it('shows provider cancellation on the rendered Google button path', async () => {
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    Object.defineProperty(fixture.componentInstance, 'googleConfigured', { value: true });
    vi.spyOn(TestBed.inject(GoogleIdentityService), 'signIn').mockRejectedValue(new GoogleIdentityCancelledError());
    fixture.detectChanges(); (fixture.nativeElement.querySelector('.switch-mode button') as HTMLButtonElement).click(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.google-button') as HTMLButtonElement).click();
    await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('cancelled');
    expect(api.googleSignIn).not.toHaveBeenCalled();
    expect(auth.googleModalOpen()).toBe(true);
  });

  it('reports a challenge failure without opening the provider', async () => {
    api.googleChallenge.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    Object.defineProperty(fixture.componentInstance, 'googleConfigured', { value: true });
    const identity = vi.spyOn(TestBed.inject(GoogleIdentityService), 'signIn');
    fixture.detectChanges(); (fixture.nativeElement.querySelector('.switch-mode button') as HTMLButtonElement).click(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.google-button') as HTMLButtonElement).click();
    await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    expect(identity).not.toHaveBeenCalled(); expect(api.googleSignIn).not.toHaveBeenCalled();
    expect(auth.isBuyerSignedIn()).toBe(false);
  });

  it('ignores a rendered attempt whose challenge arrives after invalidation', async () => {
    const pending = new Subject<{ nonce: string; expiresAtUtc: string }>();
    api.googleChallenge.mockReturnValue(pending);
    const callback = vi.fn(); auth.openGoogleSignIn(callback);
    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    Object.defineProperty(fixture.componentInstance, 'googleConfigured', { value: true });
    const identity = vi.spyOn(TestBed.inject(GoogleIdentityService), 'signIn');
    fixture.detectChanges(); (fixture.nativeElement.querySelector('.switch-mode button') as HTMLButtonElement).click(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.google-button') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(api.googleChallenge).toHaveBeenCalledOnce());
    auth.invalidate(); pending.next({ nonce: 'n'.repeat(43), expiresAtUtc: '2026-12-13T00:00:00Z' }); pending.complete();
    await fixture.whenStable(); fixture.detectChanges();
    expect(identity).not.toHaveBeenCalled(); expect(api.googleSignIn).not.toHaveBeenCalled();
    expect(callback).not.toHaveBeenCalled(); expect(auth.isBuyerSignedIn()).toBe(false);
  });

  it('does not accept a rendered attempt when its sign-in response arrives after invalidation', async () => {
    const pending = new Subject<{ userId: string; role: string; accessToken: string; tokenType: string; expiresIn: number }>();
    api.googleSignIn.mockReturnValue(pending);
    const callback = vi.fn(); auth.openGoogleSignIn(callback);
    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    Object.defineProperty(fixture.componentInstance, 'googleConfigured', { value: true });
    vi.spyOn(TestBed.inject(GoogleIdentityService), 'signIn').mockResolvedValue('provider-token');
    fixture.detectChanges(); (fixture.nativeElement.querySelector('.switch-mode button') as HTMLButtonElement).click(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.google-button') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(api.googleSignIn).toHaveBeenCalledOnce());
    auth.invalidate(); pending.next({ userId: 'a23c7ab3-7f95-47a5-8138-a7547e730430', role: 'Buyer', accessToken: 'stale-token', tokenType: 'Bearer', expiresIn: 900 }); pending.complete();
    await fixture.whenStable(); fixture.detectChanges();
    expect(auth.isBuyerSignedIn()).toBe(false); expect(callback).not.toHaveBeenCalled();
    expect(api.logout).toHaveBeenCalledTimes(2);
  });

  async function openBuyerSignIn() {
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.switch-mode button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const email = fixture.nativeElement.querySelector('#buyer-email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#buyer-password') as HTMLInputElement;
    const component = fixture.componentInstance as any;
    component.email.set('buyer@example.com'); component.password.set('retry-password');
    fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    return { fixture, email, password, submit: fixture.nativeElement.querySelector('.primary-button') as HTMLButtonElement };
  }

  it('keeps credentials on a failed login and permits retry with the same password', async () => {
    const login = vi.spyOn(auth, 'loginDetailed').mockResolvedValue({ ok: false, reason: 'credentials' });
    const { fixture, email, password, submit } = await openBuyerSignIn();
    submit.click(); await fixture.whenStable(); fixture.detectChanges();
    expect(login).toHaveBeenCalledOnce();
    expect(login).toHaveBeenCalledWith('Buyer', { email: 'buyer@example.com', password: 'retry-password' });
    expect(password.value).toBe('retry-password');
    expect(email.value).toBe('buyer@example.com');
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Email or password');
  });

  it('does not submit an invalid form', async () => {
    const login = vi.spyOn(auth, 'loginDetailed');
    const { fixture, password, submit } = await openBuyerSignIn();
    (fixture.componentInstance as any).password.set(''); fixture.detectChanges();
    submit.click(); await fixture.whenStable(); fixture.detectChanges();
    expect(login).not.toHaveBeenCalled();
    expect(api.logout).not.toHaveBeenCalled();
  });

  it('clears the password only after successful Buyer authentication', async () => {
    const login = vi.spyOn(auth, 'loginDetailed').mockResolvedValue({ ok: true });
    vi.spyOn(auth, 'isBuyerSignedIn').mockReturnValue(true);
    const { fixture, submit } = await openBuyerSignIn();
    submit.click(); await fixture.whenStable(); fixture.detectChanges();
    expect(login).toHaveBeenCalledOnce();
    expect((fixture.componentInstance as any).password()).toBe('');
    expect(auth.googleModalOpen()).toBe(false);
  });

  it('prevents duplicate submission while Buyer login is pending', async () => {
    let resolveLogin!: (result: { ok: false; reason: 'credentials' }) => void;
    const login = vi.spyOn(auth, 'loginDetailed').mockImplementation(() => new Promise(resolve => { resolveLogin = resolve; }));
    const { fixture, password, submit } = await openBuyerSignIn();
    submit.click(); submit.click(); fixture.detectChanges();
    expect(login).toHaveBeenCalledOnce();
    expect(password.value).toBe('retry-password');
    resolveLogin({ ok: false, reason: 'credentials' });
    await fixture.whenStable(); fixture.detectChanges();
    expect(password.value).toBe('retry-password');
  });
});
