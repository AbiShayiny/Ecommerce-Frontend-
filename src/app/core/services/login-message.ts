import { LoginResult } from './auth.service';

export function loginError(result: Exclude<LoginResult, { ok: true }>): string {
  switch (result.reason) {
    case 'credentials': return 'Email or password was not accepted.';
    case 'pending': return 'Your supplier account is pending approval.';
    case 'rejected': return `Your supplier application was rejected. ${result.rejectionReason ?? ''}`;
    case 'forbidden': return 'Sign-in was not permitted. Check your connection and try again.';
    case 'rate-limit': return 'Too many attempts. Please try again later.';
    case 'mismatch': return 'This account cannot sign in through this portal.';
    default: return 'Sign-in is unavailable. Please try again later.';
  }
}
