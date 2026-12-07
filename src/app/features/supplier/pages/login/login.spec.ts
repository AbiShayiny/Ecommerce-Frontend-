import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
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

    (el.querySelector('.forgot-link') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.info-banner')?.textContent).toContain('support@bidlify.lk');
  });

  it('validates empty fields, redirects pending suppliers, and logs in approved suppliers', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(SupplierLoginComponent);
    const comp = fixture.componentInstance as any;
    fixture.detectChanges();

    comp.email.set('');
    comp.login();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.error-banner')?.textContent).toContain(
      'Please enter both email and password.',
    );

    comp.email.set('amaya@pulsecircuit.lk');
    comp.password.set('Pending@2026');
    comp.login();
    expect(navSpy).toHaveBeenCalledWith(['/supplier/pending-approval']);

    comp.email.set('supplier@bidlify.lk');
    comp.password.set('Supplier@2026');
    comp.login();
    expect(navSpy).toHaveBeenCalledWith(['/supplier/dashboard']);
  });
});

