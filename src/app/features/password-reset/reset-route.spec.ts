import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthenticationApi } from '../../core/api/authentication-api';
import { AuthService } from '../../core/services/auth.service';
import { ResetPasswordComponent } from './reset-password';

@Component({ standalone: true, imports: [RouterOutlet], template: '<router-outlet />' })
class Host {}
describe('reset route', () => {
  it('removes query parameters from Angular router state after in-app navigation', async () => {
    const api = { confirmPasswordReset: vi.fn(() => of({})) };
    const auth = { sessionVersion: () => 1, session: () => ({ status: 'unauthenticated' }), revalidateCurrentSession: vi.fn() };
    TestBed.configureTestingModule({ imports: [Host], providers: [provideRouter([{ path: 'reset-password', component: ResetPasswordComponent }]), { provide: AuthenticationApi, useValue: api }, { provide: AuthService, useValue: auth }] });
    const fixture = TestBed.createComponent(Host), router = TestBed.inject(Router); fixture.detectChanges();
    await router.navigateByUrl('/reset-password?email=synthetic%40example.invalid&token=A%2BB');
    await new Promise(resolve => setTimeout(resolve, 0)); fixture.detectChanges();
    expect(router.url).toBe('/reset-password');
    expect(fixture.nativeElement.textContent).toContain('Choose a new password');
  });
});
