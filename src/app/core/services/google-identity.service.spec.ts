import { describe, expect, it, vi } from 'vitest';
import { GoogleIdentityCancelledError, GoogleIdentityService, GoogleIdentityUnavailableError } from './google-identity.service';

describe('Google Identity Services adapter', () => {
  it('fails closed when the client ID is not configured', async () => {
    await expect(new GoogleIdentityService().signIn('nonce')).rejects.toBeInstanceOf(GoogleIdentityUnavailableError);
  });

  it('initializes Google with the backend nonce and returns only the ID token', async () => {
    const initialize = vi.fn();
    const prompt = vi.fn((listener: (notification: object) => void) => {
      initialize.mock.calls[0][0].callback({ credential: 'google-id-token' });
      void listener;
    });
    vi.stubGlobal('google', { accounts: { id: { initialize, prompt, cancel: vi.fn() } } });
    const service = new GoogleIdentityService();
    (service as any).clientId = 'client-id.apps.googleusercontent.com';

    await expect(service.signIn('n'.repeat(43))).resolves.toBe('google-id-token');
    expect(initialize).toHaveBeenCalledWith(expect.objectContaining({ client_id: 'client-id.apps.googleusercontent.com', nonce: 'n'.repeat(43) }));
    vi.unstubAllGlobals();
  });

  it('maps a dismissed Google prompt to cancellation', async () => {
    const initialize = vi.fn();
    const prompt = vi.fn((listener: (notification: { isDismissedMoment: () => boolean }) => void) => listener({ isDismissedMoment: () => true }));
    vi.stubGlobal('google', { accounts: { id: { initialize, prompt, cancel: vi.fn() } } });
    const service = new GoogleIdentityService();
    (service as any).clientId = 'client-id.apps.googleusercontent.com';

    await expect(service.signIn('n'.repeat(43))).rejects.toBeInstanceOf(GoogleIdentityCancelledError);
    vi.unstubAllGlobals();
  });
  it('settles only once when the provider invokes its callback twice', async () => {
    const initialize = vi.fn();
    const prompt = vi.fn(() => {
      initialize.mock.calls[0][0].callback({ credential: 'first-token' });
      initialize.mock.calls[0][0].callback({ credential: 'second-token' });
    });
    vi.stubGlobal('google', { accounts: { id: { initialize, prompt, cancel: vi.fn() } } });
    try {
      const service = new GoogleIdentityService();
      (service as any).clientId = 'client-id.apps.googleusercontent.com';
      await expect(service.signIn('n'.repeat(43))).resolves.toBe('first-token');
    } finally { vi.unstubAllGlobals(); }
  });
});
