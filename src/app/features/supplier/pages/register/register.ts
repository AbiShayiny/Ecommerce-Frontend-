import { Component, DestroyRef, Injector, OnDestroy, OnInit, inject, input, output, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../../core/services/auth.service';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthenticationApi, SupplierRegistrationResponse, SupplierReapplicationResponse } from '../../../../core/api/authentication-api';
import { PublicCategoriesService, PublicCategory } from '../../../../core/api/public-categories.service';
import { NEW_PASSWORD_MAX_LENGTH, NEW_PASSWORD_MIN_LENGTH, registrationError, validEmail, validPassword, validPhone } from '../../../../core/services/registration-validation';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';

@Component({ selector: 'app-supplier-register', standalone: true, imports: [FormsModule, RouterLink, BackButtonComponent], templateUrl: './register.html', styleUrl: './register.scss' })
export class SupplierRegisterComponent implements OnInit, OnDestroy {
  protected readonly passwordMin = NEW_PASSWORD_MIN_LENGTH;
  protected readonly passwordMax = NEW_PASSWORD_MAX_LENGTH;
  private readonly injector = inject(Injector);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly modalMode = input<boolean>(false);
  readonly switchToLogin = output<void>();
  readonly viewPending = output<void>();
  readonly busyChange = output<boolean>();
  protected readonly reapply = this.route.snapshot.routeConfig?.path === 'reapply';
  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly categoryStatus = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly selected = signal<number[]>([]);
  protected readonly loading = signal(false);
  protected readonly submitted = signal(false);
  protected readonly uncertain = signal(false);
  protected readonly error = signal('');
  protected readonly resultMessage = signal('');
  protected front: File | null = null;
  protected back: File | null = null;
  protected form = { BusinessName: '', BusinessRegistrationNumber: '', ContactNumber: '', District: '', BusinessType: '', BusinessOfficialMail: '', BusinessAddress: '', CityOrTown: '', BusinessDescription: '', FullName: '', ResidentialAddress: '', NICNumber: '', MobileNumber: '', Email: '', Password: '', ConfirmPassword: '' };
  ngOnInit(): void {
    try {
      this.injector.get(PublicCategoriesService).list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: values => {
          const byId = new Map(values.map(item => [item.id, item]));
          const eligible = values.filter(item => {
            const parent = item.parentId === null ? undefined : byId.get(item.parentId);
            const root = parent?.parentId === null || parent?.parentId === undefined ? undefined : byId.get(parent.parentId);
            return item.isActive && parent?.isActive && root?.isActive && root.parentId === null && root.code === 'electronics';
          });
          this.categories.set(eligible); this.categoryStatus.set('ready');
        }, error: () => this.categoryStatus.set('error'),
      });
    } catch { this.categoryStatus.set('error'); }
  }
  ngOnDestroy(): void { this.clearSecrets(); }
  private clearSecrets(): void { this.form.Password = ''; this.form.ConfirmPassword = ''; this.form.NICNumber = ''; this.front = null; this.back = null; }
  protected toggleCategory(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selected.update(ids => checked ? [...ids.filter(value => value !== id), id] : ids.filter(value => value !== id));
  }
  protected onFile(side: 'front' | 'back', event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (side === 'front') this.front = file; else this.back = file;
  }
  private validFile(file: File | null): boolean {
    return file === null || (file.size > 0 && file.size <= 5 * 1024 * 1024 && /\.(jpg|jpeg|png)$/i.test(file.name) && ['image/jpeg', 'image/png'].includes(file.type));
  }
  protected submit(): void {
    if (this.loading() || this.submitted() || this.uncertain()) return;
    const f = this.form; const ids = this.selected();
    const required = [f.BusinessName, f.BusinessRegistrationNumber, f.ContactNumber, f.District, f.BusinessType, f.BusinessOfficialMail, f.BusinessAddress, f.CityOrTown, f.FullName, f.ResidentialAddress, f.NICNumber, f.MobileNumber, f.Email, f.Password];
    if (required.some(value => !value.trim()) || f.BusinessRegistrationNumber.length > 50 || !validEmail(f.BusinessOfficialMail.trim()) || !validEmail(f.Email.trim()) || !validPhone(f.ContactNumber.trim()) || !validPhone(f.MobileNumber.trim()) || (!this.reapply && (!validPassword(f.Password) || f.Password !== f.ConfirmPassword))) {
      this.error.set(this.reapply ? 'Complete the required fields and enter valid emails and phone numbers.' : `Complete the required fields, valid emails and phone numbers, and matching password. New passwords require ${this.passwordMin} to ${this.passwordMax} characters.`); return;
    }
    if (this.categoryStatus() !== 'ready' || !ids.length || new Set(ids).size !== ids.length || ids.some(id => !this.categories().some(category => category.id === id))) {
      this.error.set('Select at least one available category.'); return;
    }
    if ((!this.reapply && (!this.front || !this.back)) || !this.validFile(this.front) || !this.validFile(this.back) || (this.front && this.front === this.back)) {
      this.error.set('Provide distinct JPEG or PNG NIC images, each between 1 byte and 5 MB. Reapplication files may be omitted only if existing documents can be reused.'); return;
    }
    const estimatedBytes = new Blob(Object.values(f)).size + (this.front?.size ?? 0) + (this.back?.size ?? 0);
    if (estimatedBytes > 11 * 1024 * 1024) { this.error.set('The application is too large. Reduce the submitted data.'); return; }
    const form = new FormData();
    for (const [key, value] of Object.entries(f)) {
      if (key === 'ConfirmPassword' && this.reapply) continue;
      const actualKey = key === 'Email' && this.reapply ? 'AccountEmail' : key;
      form.append(actualKey, key === 'Password' || key === 'ConfirmPassword' ? value : value.trim());
    }
    for (const id of ids) form.append('CategoryIds', String(id));
    if (this.front) form.append('NicFrontDocument', this.front);
    if (this.back) form.append('NicBackDocument', this.back);
    const version = this.auth.sessionVersion();
    this.loading.set(true); this.busyChange.emit(true); this.error.set('');
    const api = this.injector.get(AuthenticationApi);
    const request: Observable<SupplierRegistrationResponse | SupplierReapplicationResponse> = this.reapply ? api.reapplySupplier(form) : api.registerSupplier(form);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => {
        this.loading.set(false); this.busyChange.emit(false);
        if (this.auth.sessionVersion() !== version || !value || value.approvalStatus !== 1 || (this.reapply && (!('reappliedAtUtc' in value) || typeof value.reappliedAtUtc !== 'string' || Number.isNaN(Date.parse(value.reappliedAtUtc))))) {
          this.uncertain.set(true); this.error.set('The result could not be confirmed. Contact support before retrying.'); this.clearSecrets(); return;
        }
        this.resultMessage.set(this.reapply && 'reappliedAtUtc' in value ? `Reapplication submitted; pending approval. Submitted at ${value.reappliedAtUtc}.` : 'Registration submitted; pending approval.');
        this.clearSecrets(); this.submitted.set(true);
      },
      error: error => { this.loading.set(false); this.busyChange.emit(false); this.form.Password = ''; this.form.ConfirmPassword = ''; this.uncertain.set(this.auth.sessionVersion() !== version || !(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500); if (this.uncertain()) this.clearSecrets(); this.error.set(this.auth.sessionVersion() !== version ? 'The result could not be confirmed. Contact support before retrying.' : registrationError(error)); },
    });
  }
  protected onLoginClick(): void { if (this.loading()) return; if (this.modalMode()) this.switchToLogin.emit(); else void this.router.navigate(['/supplier/login']); }
  protected goToPending(): void { if (this.loading()) return; if (this.modalMode()) this.viewPending.emit(); else void this.router.navigate(['/supplier/login']); }
}
