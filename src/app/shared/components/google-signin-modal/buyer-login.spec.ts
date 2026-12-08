import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/services/auth.service';
import { GoogleSignInModalComponent } from './google-signin-modal';

describe('Buyer password login', () => {
  it('calls the buyer session method and closes on an authenticated result', async () => {
    TestBed.configureTestingModule({ imports: [GoogleSignInModalComponent], providers: [provideRouter([])] });
    const auth = TestBed.inject(AuthService);
    const login = vi.spyOn(auth, 'loginDetailed').mockResolvedValue({ ok: true });
    vi.spyOn(auth, 'isBuyerSignedIn').mockReturnValue(true);
    auth.openGoogleSignIn();
    const fixture = TestBed.createComponent(GoogleSignInModalComponent), c = fixture.componentInstance as any;
    c.email.set('buyer@example.invalid'); c.password.set('short'); await c.signIn();
    expect(login).toHaveBeenCalledWith('Buyer', { email: 'buyer@example.invalid', password: 'short' });
    expect(auth.googleModalOpen()).toBe(false); expect(c.password()).toBe('');
    expect(c.registering()).toBe(true);
  });
  it('shows a generic failure and keeps the modal open', async () => {
    TestBed.configureTestingModule({ imports: [GoogleSignInModalComponent], providers: [provideRouter([])] });
    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'loginDetailed').mockResolvedValue({ ok: false, reason: 'credentials' }); auth.openGoogleSignIn();
    const c = TestBed.createComponent(GoogleSignInModalComponent).componentInstance as any;
    c.email.set('buyer@example.invalid'); c.password.set('bad'); await c.signIn();
    expect(c.error()).toContain('not accepted'); expect(auth.googleModalOpen()).toBe(true);
  });
});
