import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AccountProfileService } from '../../../core/services/account-profile.service';
import { AuthService } from '../../../core/services/auth.service';
import { NavbarComponent } from './navbar';
import { GoogleSignInModalComponent } from '../google-signin-modal/google-signin-modal';

describe('navbar authenticated account', () => {
  it('opens registration from the guest account icon', () => {
    TestBed.configureTestingModule({ imports: [NavbarComponent, GoogleSignInModalComponent], providers: [provideRouter([])] });
    const nav = TestBed.createComponent(NavbarComponent), modal = TestBed.createComponent(GoogleSignInModalComponent);
    nav.detectChanges(); modal.detectChanges();
    nav.nativeElement.querySelector('.profile-icon-btn').click(); modal.detectChanges();
    expect(modal.nativeElement.querySelector('app-buyer-registration')).toBeTruthy();
    expect(modal.nativeElement.querySelector('#buyer-email')).toBeNull();
  });
  it('presents the backend profile and invokes local and server logout', async () => {
    const profile = signal({ name: 'Backend Buyer', email: 'buyer@example.invalid', subtitle: null });
    TestBed.configureTestingModule({ imports: [NavbarComponent], providers: [provideRouter([]), { provide: AccountProfileService, useValue: { profile, status: signal('loaded') } }] });
    const auth = TestBed.inject(AuthService), router = TestBed.inject(Router);
    vi.spyOn(auth, 'isBuyerSignedIn').mockReturnValue(true);
    const logout = vi.spyOn(auth, 'logout').mockResolvedValue(false);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(NavbarComponent); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.buyer-name').textContent).toContain('Backend Buyer');
    fixture.nativeElement.querySelector('.signout-pill-btn').click();
    await fixture.whenStable();
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
