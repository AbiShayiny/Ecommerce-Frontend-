import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthenticationApi } from '../../../../core/api/authentication-api';
import { PublicCategoriesService } from '../../../../core/api/public-categories.service';
import { AuthService } from '../../../../core/services/auth.service';
import { SupplierRegisterComponent } from './register';

const category = (id: number, parentId: number | null, code: string) => ({ id, parentId, parentCategoryId: parentId, code, name: code, description: null, isActive: true });
const all = [category(1, null, 'electronics'), category(2, 1, 'phones'), category(3, 2, 'smartphones')];
const details = { BusinessName: 'Example', BusinessRegistrationNumber: 'AB1', ContactNumber: '+94123456789', District: 'Example', BusinessType: 'Sole', BusinessOfficialMail: 'business@example.invalid', BusinessAddress: 'Example', CityOrTown: 'Example', BusinessDescription: '', FullName: 'Synthetic', ResidentialAddress: 'Example', NICNumber: 'synthetic', MobileNumber: '+94123456789', Email: 'supplier@example.invalid', Password: 'synthetic-password', ConfirmPassword: 'synthetic-password' };
function setup(reapply = false, categoryResponse = of(all)) {
  const api = { registerSupplier: vi.fn((_form: FormData) => of({ approvalStatus: 1, message: 'pending' })), reapplySupplier: vi.fn((_form: FormData) => of({ approvalStatus: 1, reappliedAtUtc: '2026-01-01T00:00:00Z' })) };
  TestBed.configureTestingModule({ imports: [SupplierRegisterComponent], providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: reapply ? 'reapply' : 'register' } } } }, { provide: AuthenticationApi, useValue: api }, { provide: PublicCategoriesService, useValue: { list: () => categoryResponse } }] });
  const fixture = TestBed.createComponent(SupplierRegisterComponent); fixture.detectChanges();
  const c = fixture.componentInstance as any; c.form = { ...details }; c.selected.set([3]);
  return { api, c, auth: TestBed.inject(AuthService), fixture };
}
describe('Supplier applications', () => {
  it('captures typed password and confirmation and sends both unchanged', async () => {
    const { api, c, fixture } = setup();
    c.front = new File(['front'], 'front.jpg', { type: 'image/jpeg' });
    c.back = new File(['back'], 'back.png', { type: 'image/png' });
    fixture.detectChanges(); await fixture.whenStable();
    const password = fixture.nativeElement.querySelector('[name="password"]') as HTMLInputElement;
    const confirmation = fixture.nativeElement.querySelector('[name="confirmation"]') as HTMLInputElement;
    password.value = 'Example123'; password.dispatchEvent(new Event('input'));
    confirmation.value = 'Example123'; confirmation.dispatchEvent(new Event('input'));
    expect(c.form.Password).toBe('Example123');
    expect(c.form.ConfirmPassword).toBe('Example123');
    c.submit();
    const data = api.registerSupplier.mock.calls[0][0] as FormData;
    expect(data.get('Password')).toBe('Example123');
    expect(data.get('ConfirmPassword')).toBe('Example123');
  });
  it('shows active main categories and submits selected IDs without subcategories', () => {
    const mains = Array.from({ length: 12 }, (_, index) => category(index + 2, 1, `main-${index}`));
    const inactive = { ...category(20, 1, 'inactive'), isActive: false };
    const otherRoot = category(21, null, 'other-root');
    const outside = category(22, 21, 'outside');
    const { api, c, fixture } = setup(false, of([category(1, null, 'electronics'), ...mains, inactive, otherRoot, outside]));
    fixture.detectChanges();
    expect(c.categories().map((item: { id: number }) => item.id)).toEqual(mains.map(item => item.id));
    c.selected.set([2, 5, 13]);
    c.front = new File(['front'], 'front.jpg', { type: 'image/jpeg' });
    c.back = new File(['back'], 'back.png', { type: 'image/png' });
    c.submit();
    expect((api.registerSupplier.mock.calls[0][0] as FormData).getAll('CategoryIds')).toEqual(['2', '5', '13']);
  });
  it.each([[0, false], [7, false], [8, true], [15, true], [128, true], [129, false]])('handles a %i-character new password (accepted: %s)', (length, accepted) => {
    const { api, c, fixture } = setup();
    c.front = new File(['front'], 'front.jpg', { type: 'image/jpeg' }); c.back = new File(['back'], 'back.png', { type: 'image/png' });
    const password = 'x'.repeat(length); c.form.Password = password; c.form.ConfirmPassword = password;
    expect(fixture.nativeElement.querySelector('[name="password"]').getAttribute('minlength')).toBe('8');
    c.submit(); expect(api.registerSupplier).toHaveBeenCalledTimes(accepted ? 1 : 0);
    if (accepted) expect((api.registerSupplier.mock.calls[0][0] as FormData).get('Password')).toBe(password);
  });
  it('rejects mismatched new passwords before submitting', () => {
    const { api, c } = setup(); c.form.Password = '12345678'; c.form.ConfirmPassword = '87654321'; c.submit();
    expect(api.registerSupplier).not.toHaveBeenCalled();
  });
  it('serializes eligible category IDs and both synthetic images without a session', () => {
    const { api, c, auth } = setup();
    c.front = new File(['front'], 'front.jpg', { type: 'image/jpeg' }); c.back = new File(['back'], 'back.png', { type: 'image/png' });
    c.submit(); expect(api.registerSupplier).toHaveBeenCalledTimes(1);
    const form = api.registerSupplier.mock.calls[0][0] as FormData;
    expect(form.getAll('CategoryIds')).toEqual(['3']); expect(form.get('BusinessRegistrationNumber')).toBe('AB1');
    expect(form.get('NicFrontDocument')).toBeInstanceOf(File); expect(form.get('NicBackDocument')).toBeInstanceOf(File);
    expect(c.submitted()).toBe(true); expect(auth.isApprovedSupplier()).toBe(false); expect(c.form.Password).toBe(''); expect(c.front).toBeNull();
  });
  it('reapplies with credentials and optional replacement documents', () => {
    const { api, c, auth, fixture } = setup(true); c.form.Password = 'short';
    expect(fixture.nativeElement.querySelector('[name="password"]').hasAttribute('minlength')).toBe(false);
    c.submit();
    const form = api.reapplySupplier.mock.calls[0][0] as FormData;
    expect(form.get('AccountEmail')).toBe(details.Email); expect(form.get('Password')).toBe('short');
    expect(form.has('ConfirmPassword')).toBe(false); expect(form.has('NicFrontDocument')).toBe(false);
    expect(c.submitted()).toBe(true); expect(auth.isApprovedSupplier()).toBe(false);
  });
  it('rejects invalid category and files before sending', () => {
    const { api, c } = setup(); c.selected.set([1]); c.submit(); expect(api.registerSupplier).not.toHaveBeenCalled();
    c.selected.set([3]); c.front = new File(['x'], 'front.pdf', { type: 'application/pdf' }); c.back = new File(['x'], 'back.png', { type: 'image/png' }); c.submit();
    expect(api.registerSupplier).not.toHaveBeenCalled(); expect(c.error()).toContain('JPEG');
  });
  it('fails closed if categories fail and reports uncertain service failure without retry', () => {
    const { api, c } = setup(false, throwError(() => new Error('offline'))); c.submit(); expect(api.registerSupplier).not.toHaveBeenCalled();
    expect(c.categoryStatus()).toBe('error');
  });
  it('rejects duplicate categories and oversized documents', () => {
    const { api, c } = setup(); c.selected.set([3, 3]); c.submit();
    expect(api.registerSupplier).not.toHaveBeenCalled();
    c.selected.set([3]); c.front = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'front.jpg', { type: 'image/jpeg' });
    c.back = new File(['back'], 'back.png', { type: 'image/png' }); c.submit();
    expect(api.registerSupplier).not.toHaveBeenCalled();
  });
  it.each([[401, 'not accepted'], [403, 'not eligible'], [409, 'conflicts'], [429, 'Too many'], [503, 'could not be confirmed']])('handles reapplication response %i safely', (status, message) => {
    const { api, c, auth } = setup(true);
    api.reapplySupplier.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    c.submit(); expect(c.error()).toContain(message); expect(c.submitted()).toBe(false); expect(auth.isApprovedSupplier()).toBe(false);
    expect(api.reapplySupplier).toHaveBeenCalledTimes(1);
  });

  it('does not retry an uncertain Supplier registration result', () => {
    const { api, c } = setup();
    api.registerSupplier.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    c.front = new File(['front'], 'front.jpg', { type: 'image/jpeg' });
    c.back = new File(['back'], 'back.png', { type: 'image/png' });
    c.submit(); expect(c.error()).toContain('could not be confirmed'); expect(c.uncertain()).toBe(true);
    c.submit(); expect(api.registerSupplier).toHaveBeenCalledTimes(1); expect(c.front).toBeNull();
  });

  it('prevents a duplicate Supplier submission while awaiting the response', () => {
    const { api, c } = setup(); const pending = new Subject<any>();
    api.registerSupplier.mockReturnValue(pending);
    c.front = new File(['front'], 'front.jpg', { type: 'image/jpeg' });
    c.back = new File(['back'], 'back.png', { type: 'image/png' });
    c.submit(); c.submit(); expect(api.registerSupplier).toHaveBeenCalledTimes(1);
    pending.next({ approvalStatus: 1, message: 'pending' }); pending.complete(); expect(c.submitted()).toBe(true);
  });

});
