import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { PortalService } from '../../../../core/services/portal.service';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';

@Component({
  selector: 'app-supplier-login',
  standalone: true,
  imports: [FormsModule, RouterLink, BackButtonComponent],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class SupplierLoginComponent {
  private readonly auth = inject(AuthService);
  private readonly portal = inject(PortalService);
  private readonly router = inject(Router);

  protected readonly email = signal('supplier@bidlify.lk');
  protected readonly password = signal('Supplier@2026');
  protected readonly rememberMe = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly error = signal('');
  protected readonly forgotInfo = signal('');

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected onForgotPassword(): void {
    this.error.set('');
    this.forgotInfo.set(
      'To reset your supplier password, please contact BIDLIFY Admin support at support@bidlify.lk.',
    );
  }

  protected login(): void {
    this.forgotInfo.set('');
    if (!this.email().trim() || !this.password().trim()) {
      this.error.set('Please enter both email and password.');
      return;
    }

    const res = this.auth.loginSupplier(
      this.email(),
      this.password(),
      this.portal.suppliers(),
    );

    if (res.supplier?.approvalStatus === 'Pending') {
      void this.router.navigate(['/supplier/pending-approval']);
      return;
    }

    if (!res.ok) {
      this.error.set(res.message);
      return;
    }

    this.error.set('');
    void this.router.navigate(['/supplier/dashboard']);
  }
}
