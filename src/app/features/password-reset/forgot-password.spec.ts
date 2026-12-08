import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthenticationApi } from '../../core/api/authentication-api';
import { ForgotPasswordComponent } from './forgot-password';

describe('password reset request', () => {
  it('validates email, submits only once, and presents conditional generic feedback', () => {
    const result = new Subject<any>(); const api = { requestPasswordReset: vi.fn((_email: string) => result) };
    TestBed.configureTestingModule({ imports: [ForgotPasswordComponent], providers: [provideRouter([]), { provide: AuthenticationApi, useValue: api }] });
    const fixture = TestBed.createComponent(ForgotPasswordComponent), c = fixture.componentInstance as any;
    c.submit(); c.email = 'invalid'; c.submit(); expect(api.requestPasswordReset).not.toHaveBeenCalled();
    c.email = 'synthetic@example.invalid'; c.submit(); c.submit(); expect(api.requestPasswordReset).toHaveBeenCalledTimes(1);
    result.next({ message: 'If an eligible account exists, password reset instructions will be sent.' }); result.complete(); fixture.detectChanges();
    expect(c.success()).toBe(true); expect(c.email).toBe(''); expect(fixture.nativeElement.textContent).toContain('may be sent');
  });
  it.each([[400, 'valid email'], [429, 'Too many'], [0, 'could not be completed'], [503, 'could not be completed']])('handles %i without disclosing accounts', (status, message) => {
    const api = { requestPasswordReset: () => throwError(() => new HttpErrorResponse({ status })) };
    TestBed.configureTestingModule({ imports: [ForgotPasswordComponent], providers: [provideRouter([]), { provide: AuthenticationApi, useValue: api }] });
    const c = TestBed.createComponent(ForgotPasswordComponent).componentInstance as any;
    c.email = 'synthetic@example.invalid'; c.submit(); expect(c.success()).toBe(false); expect(c.error()).toContain(message); expect(c.email).toBe('');
  });
  it('does not claim success for a malformed response', () => {
    TestBed.configureTestingModule({ imports: [ForgotPasswordComponent], providers: [provideRouter([]), { provide: AuthenticationApi, useValue: { requestPasswordReset: () => of({}) } }] });
    const c = TestBed.createComponent(ForgotPasswordComponent).componentInstance as any;
    c.email = 'synthetic@example.invalid'; c.submit(); expect(c.success()).toBe(false);
  });
});
