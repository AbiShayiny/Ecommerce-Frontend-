import { HttpErrorResponse } from '@angular/common/http';

export function registrationError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500) return 'The outcome could not be confirmed. Do not submit again until you have checked with support.';
  if (error.status === 409) return 'The application conflicts with an existing account, business, or application status.';
  if (error.status === 401) return 'Email or password was not accepted.';
  if (error.status === 403) return 'This account is not eligible to submit this application.';
  if (error.status === 429) return 'Too many requests. Please try again later.';
  if (error.status === 400) {
    const allowed = new Set(['FullName', 'Email', 'MobileNumber', 'Password', 'ConfirmPassword', 'Address', 'District', 'BusinessName', 'BusinessRegistrationNumber', 'ContactNumber', 'BusinessType', 'BusinessOfficialMail', 'BusinessAddress', 'CityOrTown', 'ResidentialAddress', 'NICNumber', 'CategoryIds', 'NicFrontDocument', 'NicBackDocument', 'AccountEmail']);
    const fields = error.error && typeof error.error === 'object' && error.error.errors && typeof error.error.errors === 'object' ? Object.keys(error.error.errors).filter(key => allowed.has(key)) : [];
    return fields.length ? 'Check the following fields: ' + fields.join(', ') + '.' : 'The submitted details or documents were not accepted. Check the form and try again.';
  }
  if (error.status === 413 || error.status === 415) return 'The submitted details or documents were not accepted. Check the form and try again.';
  return 'The request could not be completed.';
}
export const NEW_PASSWORD_MIN_LENGTH = 8;
export const NEW_PASSWORD_MAX_LENGTH = 128;
export function validPassword(value: string): boolean { return value.length >= NEW_PASSWORD_MIN_LENGTH && value.length <= NEW_PASSWORD_MAX_LENGTH; }
export function validEmail(value: string): boolean { return value.length <= 256 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }
export function validPhone(value: string): boolean { return value.length <= 32 && /^[+\d\s().-]+$/.test(value) && /\d/.test(value); }
