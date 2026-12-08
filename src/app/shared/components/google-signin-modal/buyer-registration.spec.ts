import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthenticationApi } from '../../../core/api/authentication-api';
import { AuthService } from '../../../core/services/auth.service';
import { BuyerRegistrationComponent } from './buyer-registration';

describe('Buyer registration', () => {
  const valid = { fullName: 'Synthetic Buyer', email: 'buyer@example.invalid', mobileNumber: '+94112345678', password: 'synthetic-password', confirmPassword: 'synthetic-password', address: 'Example', district: 'Example' };
  it.each([[0, false], [7, false], [8, true], [15, true], [128, true], [129, false]])('handles a %i-character new password (accepted: %s)', (length, accepted) => {
    const pending = new Subject<any>(); const api = { registerBuyer: vi.fn((_body: { password: string }) => pending) };
    TestBed.configureTestingModule({ imports: [BuyerRegistrationComponent], providers: [{ provide: AuthenticationApi, useValue: api }] });
    const fixture = TestBed.createComponent(BuyerRegistrationComponent), c = fixture.componentInstance as any;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[name="password"]').minLength).toBe(8);
    const password = 'x'.repeat(length); c.form = { ...valid, password, confirmPassword: password }; c.submit();
    expect(api.registerBuyer).toHaveBeenCalledTimes(accepted ? 1 : 0);
    if (accepted) expect(api.registerBuyer.mock.calls[0][0].password).toBe(password);
  });
  it('validates, submits once and leaves authentication unchanged', () => {
    const pending = new Subject<any>(); const api = { registerBuyer: vi.fn(() => pending) };
    TestBed.configureTestingModule({ imports: [BuyerRegistrationComponent], providers: [{ provide: AuthenticationApi, useValue: api }] });
    const auth = TestBed.inject(AuthService), c = TestBed.createComponent(BuyerRegistrationComponent).componentInstance as any;
    c.submit(); expect(api.registerBuyer).not.toHaveBeenCalled();
    c.form = { ...valid }; c.submit(); c.submit(); expect(api.registerBuyer).toHaveBeenCalledTimes(1);
    expect(api.registerBuyer).toHaveBeenCalledWith(valid);
    pending.next({ userId: 'a23c7ab3-7f95-47a5-8138-a7547e730430', role: 'Buyer', message: 'Registered' }); pending.complete();
    expect(c.success()).toBe(true); expect(c.form.password).toBe(''); expect(auth.isBuyerSignedIn()).toBe(false);
  });
  it('does not submit short or mismatched passwords', () => {
    const api = { registerBuyer: vi.fn(() => of({})) };
    TestBed.configureTestingModule({ imports: [BuyerRegistrationComponent], providers: [{ provide: AuthenticationApi, useValue: api }] });
    const c = TestBed.createComponent(BuyerRegistrationComponent).componentInstance as any;
    c.form = { ...valid, password: 'short', confirmPassword: 'short' }; c.submit();
    c.form = { ...valid, confirmPassword: 'different-password' }; c.submit();
    expect(api.registerBuyer).not.toHaveBeenCalled();
  });
  it('does not report success for a conflict or retry an uncertain outcome', () => {
    const api = { registerBuyer: vi.fn().mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409 }))).mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 }))) };
    TestBed.configureTestingModule({ imports: [BuyerRegistrationComponent], providers: [{ provide: AuthenticationApi, useValue: api }] });
    const c = TestBed.createComponent(BuyerRegistrationComponent).componentInstance as any;
    c.form = { ...valid }; c.submit(); expect(c.error()).toContain('conflicts'); expect(c.success()).toBe(false);
    c.form = { ...valid }; c.submit(); expect(c.error()).toContain('could not be confirmed');
    c.form = { ...valid }; c.submit(); expect(api.registerBuyer).toHaveBeenCalledTimes(2);
  });
  it('ignores a result after the session changes', () => {
    const pending = new Subject<any>(); const api = { registerBuyer: vi.fn(() => pending) };
    TestBed.configureTestingModule({ imports: [BuyerRegistrationComponent], providers: [{ provide: AuthenticationApi, useValue: api }] });
    const auth = TestBed.inject(AuthService), c = TestBed.createComponent(BuyerRegistrationComponent).componentInstance as any;
    c.form = { ...valid }; c.submit(); auth.invalidate();
    pending.next({ userId: 'a23c7ab3-7f95-47a5-8138-a7547e730430', role: 'Buyer' }); pending.complete();
    expect(c.success()).toBe(false); expect(c.error()).toContain('could not be confirmed');
  });

});
