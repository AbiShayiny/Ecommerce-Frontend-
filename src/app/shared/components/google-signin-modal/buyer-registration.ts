import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthenticationApi } from '../../../core/api/authentication-api';
import { AuthService } from '../../../core/services/auth.service';
import { NEW_PASSWORD_MAX_LENGTH, NEW_PASSWORD_MIN_LENGTH, registrationError, validEmail, validPassword, validPhone } from '../../../core/services/registration-validation';

@Component({ selector: 'app-buyer-registration', standalone: true, imports: [FormsModule], styleUrl: './buyer-registration.scss', template: `
  @if (!success()) {
    @if (error()) { <p role="alert">{{ error() }}</p> }
    <form class="registration-form" (ngSubmit)="submit()">
      <label>Full name <input name="fullName" [(ngModel)]="form.fullName" maxlength="200" required /></label>
      <label>Email <input name="email" type="email" [(ngModel)]="form.email" maxlength="256" required /></label>
      <label>Mobile number <input name="mobileNumber" type="tel" [(ngModel)]="form.mobileNumber" maxlength="32" required /></label>
      <label>Address <input name="address" [(ngModel)]="form.address" maxlength="500" required /></label>
      <label>District <input name="district" [(ngModel)]="form.district" maxlength="100" required /></label>
      <label>Password <input name="password" type="password" autocomplete="new-password" [(ngModel)]="form.password" [minlength]="passwordMin" [maxlength]="passwordMax" required /></label>
      <label>Confirm password <input name="confirmPassword" type="password" autocomplete="new-password" [(ngModel)]="form.confirmPassword" [minlength]="passwordMin" [maxlength]="passwordMax" required /></label>
      <p class="password-hint">Use {{ passwordMin }} to {{ passwordMax }} characters for your password.</p>
      <button class="primary-button" type="submit" [disabled]="loading() || uncertain()">{{ loading() ? 'Submitting...' : 'Create Account' }}</button>
    </form>
    <p class="switch-mode">Already have an account? <button type="button" [disabled]="loading()" (click)="back.emit()">Sign In</button></p>
  }
` })
export class BuyerRegistrationComponent {
  protected readonly passwordMin = NEW_PASSWORD_MIN_LENGTH;
  protected readonly passwordMax = NEW_PASSWORD_MAX_LENGTH;
  private readonly api = inject(AuthenticationApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);
  readonly back = output<void>();
  readonly registered = output<void>();
  readonly busyChange = output<boolean>();
  protected readonly loading = signal(false);
  protected readonly success = signal(false);
  protected readonly uncertain = signal(false);
  protected readonly error = signal('');
  protected form = { fullName: '', email: '', mobileNumber: '', password: '', confirmPassword: '', address: '', district: '' };
  ngOnDestroy(): void { this.form.password = ''; this.form.confirmPassword = ''; }
  protected submit(): void {
    if (this.loading() || this.success() || this.uncertain()) return;
    const f = this.form;
    if (!f.fullName.trim() || f.fullName.length > 200 || !validEmail(f.email.trim()) || !validPhone(f.mobileNumber.trim()) || !f.address.trim() || f.address.length > 500 || !f.district.trim() || f.district.length > 100 || !validPassword(f.password) || f.password !== f.confirmPassword) {
      this.error.set(`Check all required fields, email, phone, and matching password of ${this.passwordMin} to ${this.passwordMax} characters.`); return;
    }
    const version = this.auth.sessionVersion();
    this.loading.set(true); this.busyChange.emit(true); this.error.set('');
    this.api.registerBuyer({ ...f, fullName: f.fullName.trim(), email: f.email.trim(), mobileNumber: f.mobileNumber.trim(), address: f.address.trim(), district: f.district.trim() }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => {
        this.loading.set(false); this.busyChange.emit(false);
        if (this.auth.sessionVersion() !== version || !value || value.role !== 'Buyer' || typeof value.userId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.userId)) { f.password = ''; f.confirmPassword = ''; this.uncertain.set(true); this.error.set('The result could not be confirmed. Contact support before retrying.'); return; }
        f.password = ''; f.confirmPassword = ''; this.success.set(true); this.registered.emit();
      },
      error: error => { this.loading.set(false); this.busyChange.emit(false); f.password = ''; f.confirmPassword = ''; this.uncertain.set(this.auth.sessionVersion() !== version || !(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500); this.error.set(this.auth.sessionVersion() !== version ? 'The result could not be confirmed. Contact support before retrying.' : registrationError(error)); },
    });
  }
}
