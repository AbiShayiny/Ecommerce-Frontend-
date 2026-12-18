import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthenticationApi } from '../../core/api/authentication-api';
import { AuthService } from '../../core/services/auth.service';
import { captureResetLink } from './reset-link';
import { ResetPasswordComponent } from './reset-password';

const success = { message: 'Password reset successfully. Please sign in again.' };
function setup(query: Record<string, string> | null, response: any = of(success), active = false) {
  const api = { confirmPasswordReset: vi.fn((_body: unknown) => response) };
  const auth = { sessionVersion: vi.fn(() => 4), session: vi.fn(() => active ? { status: 'authenticated', role: 'Admin', userId: 'other', expiresAt: Date.now() + 10000 } : { status: 'unauthenticated' }), revalidateCurrentSession: vi.fn(), logout: vi.fn() };
  TestBed.configureTestingModule({ imports: [ResetPasswordComponent], providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query || {}) } } }, { provide: AuthenticationApi, useValue: api }, { provide: AuthService, useValue: auth }] });
  const fixture = TestBed.createComponent(ResetPasswordComponent), c = fixture.componentInstance as any;
  return { api, auth, c, fixture };
}
describe('password reset confirmation', () => {
  it.each([[0, false], [14, false], [15, true], [16, true], [128, true], [129, false]])('handles a %i-character new password (accepted: %s)', (length, accepted) => {
    const { api, c, fixture } = setup({ email: 'synthetic@example.invalid', token: 'synthetic' });
    fixture.detectChanges(); expect(fixture.nativeElement.querySelector('#new-password').minLength).toBe(15);
    const password = 'x'.repeat(length); c.newPassword = password; c.confirmPassword = password; c.submit();
    expect(api.confirmPasswordReset).toHaveBeenCalledTimes(accepted ? 1 : 0);
    if (accepted) expect(api.confirmPasswordReset.mock.calls[0][0]).toMatchObject({ newPassword: password, confirmPassword: password });
  });
  it('rejects missing email or token', () => {
    const { c, api } = setup({ email: 'synthetic@example.invalid' });
    expect(c.linkValid()).toBe(false); c.submit(); expect(api.confirmPasswordReset).not.toHaveBeenCalled();
  });
  it('preserves once-decoded tokens and clears credentials on success without logging out another account', () => {
    const replaceState = vi.fn();
    captureResetLink({ pathname: '/reset-password', search: '?email=synthetic%40example.invalid&token=A%2BB%2F%3D%252F' }, { state: null, replaceState });
    const { api, auth, c } = setup(null, of(success), true);
    c.newPassword = 'synthetic-password'; c.confirmPassword = 'synthetic-password'; c.submit();
    expect(api.confirmPasswordReset).toHaveBeenCalledWith({ email: 'synthetic@example.invalid', token: 'A+B/=%2F', newPassword: 'synthetic-password', confirmPassword: 'synthetic-password' });
    expect(c.success()).toBe(true); expect(c.token).toBe(''); expect(c.newPassword).toBe('');
    expect(auth.logout).not.toHaveBeenCalled(); expect(auth.revalidateCurrentSession).toHaveBeenCalledWith(4);
  });
  it('validates the password and prevents duplicate submission', () => {
    const pending = new Subject<any>(); const { api, auth, c } = setup({ email: 'synthetic@example.invalid', token: 'synthetic' }, pending);
    c.newPassword = 'short'; c.confirmPassword = 'short'; c.submit();
    c.newPassword = 'synthetic-password'; c.confirmPassword = 'different-password'; c.submit();
    expect(api.confirmPasswordReset).not.toHaveBeenCalled();
    c.confirmPassword = c.newPassword; c.submit(); c.submit(); expect(api.confirmPasswordReset).toHaveBeenCalledTimes(1);
    pending.next(success); pending.complete(); expect(c.success()).toBe(true); expect(auth.revalidateCurrentSession).not.toHaveBeenCalled(); expect(auth.logout).not.toHaveBeenCalled();
  });
  it.each([[400, 'invalid or expired'], [429, 'Too many'], [0, 'could not be confirmed'], [503, 'could not be confirmed']])('handles %i without a false success', (status, message) => {
    const { c, api } = setup({ email: 'synthetic@example.invalid', token: 'synthetic' }, throwError(() => new HttpErrorResponse({ status })));
    c.newPassword = 'synthetic-password'; c.confirmPassword = 'synthetic-password'; c.submit();
    expect(c.success()).toBe(false); expect(c.error()).toContain(message); expect(c.newPassword).toBe('');
    if (status === 0 || status === 503) { c.newPassword = 'synthetic-password'; c.confirmPassword = c.newPassword; c.submit(); expect(api.confirmPasswordReset).toHaveBeenCalledTimes(1); expect(c.token).toBe(''); }
  });
  it('does not update a disposed form from an asynchronous result', () => {
    const pending = new Subject<any>(); const { c, fixture } = setup({ email: 'synthetic@example.invalid', token: 'synthetic' }, pending);
    c.newPassword = 'synthetic-password'; c.confirmPassword = c.newPassword; c.submit(); fixture.destroy();
    pending.next(success); pending.complete(); expect(c.success()).toBe(false); expect(c.token).toBe('');
  });
});
