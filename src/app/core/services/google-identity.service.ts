import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

interface GooglePromptNotification {
  isNotDisplayed?: () => boolean;
  isSkippedMoment?: () => boolean;
  isDismissedMoment?: () => boolean;
}

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityApi {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        nonce: string;
        auto_select: boolean;
        cancel_on_tap_outside: boolean;
        callback: (response: GoogleCredentialResponse) => void;
      }): void;
      prompt(listener?: (notification: GooglePromptNotification) => void): void;
      cancel(): void;
    };
  };
}

declare global {
  var google: GoogleIdentityApi | undefined;
}

export class GoogleIdentityCancelledError extends Error {
  constructor() { super('Google sign-in was cancelled.'); }
}

export class GoogleIdentityUnavailableError extends Error {
  constructor(message = 'Google sign-in is unavailable.') { super(message); }
}

@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private readonly clientId = environment.googleClientId;
  private scriptLoad?: Promise<GoogleIdentityApi>;

  signIn(nonce: string): Promise<string> {
    if (!this.clientId.trim()) {
      return Promise.reject(new GoogleIdentityUnavailableError('Google Client ID is not configured.'));
    }

    return this.load().then(google => new Promise<string>((resolve, reject) => {
      let settled = false;
      const finish = (work: () => void): void => {
        if (settled) return;
        settled = true;
        work();
      };

      google.accounts.id.initialize({
        client_id: this.clientId,
        nonce,
        auto_select: false,
        cancel_on_tap_outside: true,
        callback: response => {
          const credential = response.credential?.trim();
          if (!credential) {
            finish(() => reject(new GoogleIdentityUnavailableError('Google did not return an ID token.')));
            return;
          }
          finish(() => resolve(credential));
        },
      });

      try {
        google.accounts.id.prompt(notification => {
          if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.() || notification.isDismissedMoment?.()) {
            finish(() => reject(new GoogleIdentityCancelledError()));
          }
        });
      } catch {
        finish(() => reject(new GoogleIdentityUnavailableError()));
      }
    }));
  }

  private load(): Promise<GoogleIdentityApi> {
    if (globalThis.google?.accounts?.id) return Promise.resolve(globalThis.google);
    if (this.scriptLoad) return this.scriptLoad;

    this.scriptLoad = new Promise<GoogleIdentityApi>((resolve, reject) => {
      if (typeof document === 'undefined') {
        reject(new GoogleIdentityUnavailableError());
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => globalThis.google?.accounts?.id
        ? resolve(globalThis.google)
        : reject(new GoogleIdentityUnavailableError());
      script.onerror = () => reject(new GoogleIdentityUnavailableError());
      document.head.appendChild(script);
    }).catch(error => {
      this.scriptLoad = undefined;
      throw error;
    });

    return this.scriptLoad;
  }
}
