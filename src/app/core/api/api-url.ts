import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiUrl {
  private readonly base = new URL(environment.apiBaseUrl.replace(/\/+$/, '') + '/', globalThis.location.origin);

  resolve(path: string): string {
    const value = path.trim();
    if (value.startsWith('//') || value.startsWith('\\')) throw new Error('Invalid API path');
    const relative = value.replace(/^\/+/, '').replace(/^api(?=\/|$)\/?/i, '');
    const url = /^[a-z][a-z\d+.-]*:/i.test(value) ? new URL(value) : new URL(relative, this.base);
    if (!this.isApiUrl(url.href)) throw new Error('URL is outside the configured API');
    return url.href;
  }

  isApiUrl(value: string): boolean {
    try {
      const url = new URL(value, globalThis.location.origin);
      return url.origin === this.base.origin && !url.username && !url.password && !/%2f|%5c/i.test(url.pathname) &&
        (url.pathname === this.base.pathname.slice(0, -1) || url.pathname.startsWith(this.base.pathname));
    } catch { return false; }
  }
}
