import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OnDestroy } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { loginError } from '../../../../core/services/login-message';
import { safeReturnUrl } from '../../../../core/guards/auth.guards';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';

@Component({ selector: 'app-supplier-login', standalone: true, imports: [FormsModule, RouterLink, BackButtonComponent], templateUrl: './login.html', styleUrl: './login.scss' })
export class SupplierLoginComponent implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly rememberMe = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly canReapply = signal(false);
  protected readonly forgotInfo = signal('');
  ngOnDestroy(): void { this.password.set(''); }
  protected togglePasswordVisibility(): void { this.showPassword.update(v => !v); }
  protected onForgotPassword(): void { this.forgotInfo.set('Password reset is not available in this interface yet.'); }
  protected async login(): Promise<void> {
    if (this.loading()) return;
    this.forgotInfo.set('');
    const email = this.email().trim();
    if (!email || !this.password()) { this.error.set('Please enter both email and password.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.error.set('Please enter a valid email address.'); return; }
    this.loading.set(true); this.error.set(''); this.canReapply.set(false);
    try {
      const result = await this.auth.loginDetailed('Supplier', { email, password: this.password() });
      if (!result.ok) { this.canReapply.set(result.reason === 'rejected'); this.error.set(loginError(result)); return; }
      if (!this.auth.isApprovedSupplier()) { this.error.set('The session changed. Please sign in again.'); return; }
      this.password.set('');
      const url = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl') ?? '');
      await this.router.navigateByUrl(url?.startsWith('/supplier/') ? url : '/supplier/dashboard');
    } finally { this.loading.set(false); }
  }
}
