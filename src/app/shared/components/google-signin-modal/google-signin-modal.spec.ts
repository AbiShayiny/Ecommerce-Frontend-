import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../../../core/services/auth.service';
import { GoogleSignInModalComponent } from './google-signin-modal';

describe('GoogleSignInModalComponent', () => {
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GoogleSignInModalComponent],
    }).compileComponents();

    auth = TestBed.inject(AuthService);
    auth.signOutBuyer();
  });

  it('renders split-layout showcase and sign-in form when opened', () => {
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.signin-showcase')).toBeTruthy();
    expect(el.querySelector('.devices-illustration svg')).toBeTruthy();
    expect(el.textContent).toContain('Welcome to BIDLIFY');
    expect(el.textContent).toContain('Your next tech upgrade starts here.');
    expect(el.textContent).toContain('Genuine Electronics');
    expect(el.textContent).toContain('Convenient Click & Collect');
    expect(el.textContent).toContain('Easy & Secure Shopping');

    expect(el.querySelector('.signin-form-panel')).toBeTruthy();
    expect(el.textContent).toContain('Sign in to continue');
    expect(el.querySelector('#google-name')).toBeTruthy();
    expect(el.querySelector('#google-email')).toBeTruthy();
    expect(el.querySelector('.google-btn')).toBeTruthy();
    expect(el.querySelector('.guest-btn')?.textContent).toContain('Continue browsing as Guest');
  });

  it('signs in buyer via mock Google Sign-In when Continue with Google is clicked', () => {
    auth.openGoogleSignIn();
    const signInSpy = vi.spyOn(auth, 'signInBuyerWithGoogle');

    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    fixture.detectChanges();

    const googleBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '.google-btn',
    ) as HTMLButtonElement;
    googleBtn.click();

    expect(signInSpy).toHaveBeenCalledWith('kasun.perera@gmail.com', 'Kasun Perera');
    expect(auth.isBuyerSignedIn()).toBe(true);
    expect(auth.googleModalOpen()).toBe(false);
  });

  it('closes modal when Continue browsing as Guest or close button is clicked', () => {
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent);
    fixture.detectChanges();

    const guestBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '.guest-btn',
    ) as HTMLButtonElement;
    guestBtn.click();
    expect(auth.googleModalOpen()).toBe(false);
    expect(auth.isBuyerSignedIn()).toBe(false);

    auth.openGoogleSignIn();
    fixture.detectChanges();
    const closeBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '.close-btn',
    ) as HTMLButtonElement;
    closeBtn.click();
    expect(auth.googleModalOpen()).toBe(false);
  });
});

