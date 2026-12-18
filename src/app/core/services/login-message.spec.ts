import { describe, expect, it } from 'vitest';
import { loginError } from './login-message';

describe('login feedback', () => {
  it('distinguishes credential, network, rate-limit, approval and generic denial failures', () => {
    expect(loginError({ ok: false, reason: 'credentials' })).toContain('not accepted');
    expect(loginError({ ok: false, reason: 'unavailable' })).toContain('unavailable');
    expect(loginError({ ok: false, reason: 'session-uncertain' })).toContain('previous session change');
    expect(loginError({ ok: false, reason: 'rate-limit' })).toContain('Too many');
    expect(loginError({ ok: false, reason: 'pending' })).toContain('pending');
    expect(loginError({ ok: false, reason: 'rejected', rejectionReason: 'Unreadable document' })).toContain('Unreadable document');
    expect(loginError({ ok: false, reason: 'forbidden' })).not.toContain('pending');
    expect(loginError({ ok: false, reason: 'mismatch' })).toContain('portal');
  });
});
