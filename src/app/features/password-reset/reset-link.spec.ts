import { describe, expect, it, vi } from 'vitest';
import { captureResetLink, takeResetLink } from './reset-link';

describe('reset link handling', () => {
  it('scrubs the URL and decodes escaped token characters exactly once', () => {
    const replaceState = vi.fn();
    captureResetLink({ pathname: '/reset-password', search: '?email=test%40example.invalid&token=A%2BB%2F%3D%252F' }, { state: null, replaceState });
    expect(replaceState).toHaveBeenCalledWith(null, '', '/reset-password');
    expect(takeResetLink()).toEqual({ email: 'test@example.invalid', token: 'A+B/=%2F' });
    expect(takeResetLink()).toBeNull();
  });
  it('scrubs and rejects duplicate, missing and malformed parameters', () => {
    const replaceState = vi.fn();
    for (const search of ['?email=a%40b.invalid&token=x&token=y', '?email=a%40b.invalid', '?email=a%40b.invalid&token=%ZZ']) {
      captureResetLink({ pathname: '/reset-password', search }, { state: null, replaceState });
      expect(takeResetLink()).toBeNull();
    }
    expect(replaceState).toHaveBeenCalledTimes(3);
  });
});
