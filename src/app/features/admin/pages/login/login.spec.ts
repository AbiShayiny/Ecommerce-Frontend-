import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/services/auth.service';
import { AdminLoginComponent } from './login';

describe('Admin login', () => {
  it('validates fields, prevents duplicate submission and navigates on a real session result', async () => {
    TestBed.configureTestingModule({ imports: [AdminLoginComponent], providers: [provideRouter([])] });
    const auth = TestBed.inject(AuthService), router = TestBed.inject(Router);
    let resolve!: (v: {ok: true}) => void;
    const login = vi.spyOn(auth, 'loginDetailed').mockReturnValue(new Promise(r => resolve = r));
    vi.spyOn(auth, 'isAdminSignedIn').mockReturnValue(true);
    const nav = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AdminLoginComponent), c = fixture.componentInstance as any;
    await c.login(); expect(login).not.toHaveBeenCalled();
    c.email.set('admin@example.invalid'); c.password.set('short');
    const first = c.login(); await c.login(); expect(login).toHaveBeenCalledTimes(1); expect(c.loading()).toBe(true);
    resolve({ ok: true }); await first;
    expect(login).toHaveBeenCalledWith('Admin', { email: 'admin@example.invalid', password: 'short' });
    expect(nav).toHaveBeenCalledWith('/admin/dashboard'); expect(c.password()).toBe('');
  });
});
