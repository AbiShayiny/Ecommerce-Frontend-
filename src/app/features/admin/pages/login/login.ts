import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { loginError } from '../../../../core/services/login-message';
import { safeReturnUrl } from '../../../../core/guards/auth.guards';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';

@Component({ selector: 'app-admin-login', standalone: true, imports: [FormsModule, RouterLink, BackButtonComponent], templateUrl: './login.html', styleUrl: './login.scss' })
export class AdminLoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly loading = signal(false);
  protected async login(): Promise<void> {
    if (this.loading()) return;
    if (!this.email().trim() || !this.password()) { this.error.set('Please enter both Admin email and password.'); return; }
    this.loading.set(true); this.error.set('');
    try {
      const result = await this.auth.loginDetailed('Admin', { email: this.email().trim(), password: this.password() });
      this.password.set('');
      if (!result.ok) { this.error.set(loginError(result)); return; }
      if (!this.auth.isAdminSignedIn()) { this.error.set('The session changed. Please sign in again.'); return; }
      const url = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl') ?? '');
      await this.router.navigateByUrl(url?.startsWith('/admin/') ? url : '/admin/dashboard');
    } finally { this.loading.set(false); }
  }
}
