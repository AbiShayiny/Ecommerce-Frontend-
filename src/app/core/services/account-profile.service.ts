import { HttpClient } from '@angular/common/http';
import { Injectable, Injector, computed, effect, inject, signal } from '@angular/core';
import { ApiUrl } from '../api/api-url';
import { AuthService, SessionRole } from './auth.service';

export interface AccountProfile { name: string | null; email: string | null; subtitle: string | null; }
type ProfileState = { status: 'unavailable' | 'loading'; version: number } | { status: 'loaded'; version: number; profile: AccountProfile };

@Injectable({ providedIn: 'root' })
export class AccountProfileService {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly state = signal<ProfileState>({ status: 'unavailable', version: -1 });
  readonly profile = computed(() => {
    const session = this.auth.session(); const value = this.state();
    return session.status === 'authenticated' && value.version === this.auth.sessionVersion() && value.status === 'loaded' ? value.profile : null;
  });
  readonly status = computed(() => {
    const session = this.auth.session(); const value = this.state();
    return session.status === 'authenticated' && value.version === this.auth.sessionVersion() ? value.status : 'unavailable';
  });
  constructor() {
    effect(onCleanup => {
      const session = this.auth.session();
      const version = this.auth.sessionVersion();
      if (session.status !== 'authenticated') { this.state.set({ status: 'unavailable', version }); return; }
      this.state.set({ status: 'loading', version });
      const http = this.injector.get(HttpClient);
      const url = this.injector.get(ApiUrl).resolve(`${session.role.toLowerCase()}/profile`);
      const subscription = http.get<unknown>(url).subscribe({
        next: data => {
          if (this.auth.sessionVersion() !== version || this.auth.session().status !== 'authenticated') return;
          const profile = this.map(session.role, data, session.userId);
          this.state.set(profile ? { status: 'loaded', version, profile } : { status: 'unavailable', version });
        },
        error: () => { if (this.auth.sessionVersion() === version) this.state.set({ status: 'unavailable', version }); },
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }
  private map(role: SessionRole, data: unknown, userId: string): AccountProfile | null {
    if (!data || typeof data !== 'object') return null;
    const value = data as Record<string, unknown>;
    const read = (field: string) => typeof value[field] === 'string' && (value[field] as string).trim() ? value[field] as string : null;
    if (role === 'Admin') {
      if (value['userId'] !== userId || value['role'] !== 'Admin' || value['isActive'] !== true) return null;
      return { name: read('email'), email: read('email'), subtitle: null };
    }
    if (role === 'Buyer') return { name: read('fullName'), email: read('email'), subtitle: null };
    return { name: read('businessName'), email: read('businessOfficialMail'), subtitle: read('ownerContactName') };
  }
}
