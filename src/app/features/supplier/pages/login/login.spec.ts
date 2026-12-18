import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../../../core/services/auth.service';
import { SupplierLoginComponent } from './login';

describe('SupplierLoginComponent (LO1)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplierLoginComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders split-screen welcome panel and supplier login form', () => {
    const fixture = TestBed.createComponent(SupplierLoginComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.welcome-panel')).toBeTruthy();
    expect(el.querySelector('.devices-illustration svg')).toBeTruthy();
    expect(el.textContent).toContain('Welcome Back, Supplier!');
    expect(el.textContent).toContain('Manage your electronics business with confidence.');
    expect(el.textContent).toContain('Manage Your Products');
    expect(el.textContent).toContain('Track Orders & Sales');
    expect(el.textContent).toContain('Monitor Your Business');

    expect(el.querySelector('.form-panel')).toBeTruthy();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Supplier Login');
    expect(el.textContent).toContain('Sign in to access your supplier dashboard.');
    expect(el.querySelector('#sup-email')).toBeTruthy();
    expect(el.querySelector('#sup-pass')).toBeTruthy();
    expect(el.querySelector('.remember-label')).toBeTruthy();
    expect(el.querySelector('.forgot-link')?.textContent).toContain('Forgot Password?');
    expect(el.querySelector('.btn-sup-primary')?.textContent?.trim()).toBe('Login');
    expect(el.querySelector('a[href="/supplier/register"]')?.textContent).toContain(
      'Register as a Supplier',
    );
  });

  it('toggles password visibility and displays forgot password guidance', () => {
    const fixture = TestBed.createComponent(SupplierLoginComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const passInput = el.querySelector('#sup-pass') as HTMLInputElement;
    const toggleBtn = el.querySelector('.toggle-pass-btn') as HTMLButtonElement;

    expect(passInput.type).toBe('password');
    toggleBtn.click();
    fixture.detectChanges();
    expect(passInput.type).toBe('text');

    expect(el.querySelector('.forgot-link')?.getAttribute('href')).toBe('/forgot-password');
  });

  it('validates input and sends the dedicated supplier login', async () => {
    const auth = TestBed.inject(AuthService);
    const login = vi.spyOn(auth, 'loginDetailed').mockResolvedValue({ ok: true });
    vi.spyOn(auth, 'isApprovedSupplier').mockReturnValue(true);
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SupplierLoginComponent);
    const comp = fixture.componentInstance as any;
    await comp.login(); expect(comp.error()).toContain('enter both');
    comp.email.set('  supplier@example.invalid  '); comp.password.set('short'); await comp.login();
    expect(login).toHaveBeenCalledWith('Supplier', { email: 'supplier@example.invalid', password: 'short' });
    expect(nav).toHaveBeenCalledWith('/supplier/dashboard');
    expect(comp.password()).toBe('');
  });

  it('rejects a phone number or malformed email before making an authentication request', async () => {
    const auth = TestBed.inject(AuthService);
    const login = vi.spyOn(auth, 'loginDetailed').mockResolvedValue({ ok: false, reason: 'credentials' });
    const fixture = TestBed.createComponent(SupplierLoginComponent);
    const comp = fixture.componentInstance as any;
    comp.email.set('+94771234567'); comp.password.set('some-password'); await comp.login();
    expect(comp.error()).toContain('valid email');
    expect(login).not.toHaveBeenCalled();
    comp.email.set('not-an-email'); await comp.login();
    expect(comp.error()).toContain('valid email');
    expect(login).not.toHaveBeenCalled();
  });

  it('retains email and password after authentication failure', async () => {
    const auth = TestBed.inject(AuthService);
    const login = vi.spyOn(auth, 'loginDetailed').mockResolvedValue({ ok: false, reason: 'credentials' });
    const fixture = TestBed.createComponent(SupplierLoginComponent);
    const comp = fixture.componentInstance as any;
    comp.email.set('supplier@example.invalid'); comp.password.set('retry-secret');
    await comp.login();
    expect(login).toHaveBeenCalledOnce();
    expect(login).toHaveBeenCalledWith('Supplier', { email: 'supplier@example.invalid', password: 'retry-secret' });
    expect(comp.email()).toBe('supplier@example.invalid');
    expect(comp.password()).toBe('retry-secret');
    expect(comp.error()).toContain('not accepted');
  });

  it('prevents duplicate Supplier login while the first attempt is pending', async () => {
    const auth = TestBed.inject(AuthService);
    let resolveLogin!: (result: { ok: false; reason: 'credentials' }) => void;
    const login = vi.spyOn(auth, 'loginDetailed').mockImplementation(() => new Promise(resolve => { resolveLogin = resolve; }));
    const fixture = TestBed.createComponent(SupplierLoginComponent);
    const comp = fixture.componentInstance as any;
    comp.email.set('supplier@example.invalid'); comp.password.set('retry-secret');
    const first = comp.login();
    await comp.login();
    expect(login).toHaveBeenCalledOnce();
    expect(comp.password()).toBe('retry-secret');
    resolveLogin({ ok: false, reason: 'credentials' });
    await first;
    expect(comp.password()).toBe('retry-secret');
  });

  it('clears the password when the Supplier login page is explicitly left', () => {
    const fixture = TestBed.createComponent(SupplierLoginComponent);
    const comp = fixture.componentInstance as any;
    comp.password.set('leave-page-secret');
    fixture.destroy();
    expect(comp.password()).toBe('');
  });
});

