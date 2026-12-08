import { Location } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './auth.service';

export interface HistoryEntry {
  url: string;
  state?: { [k: string]: unknown };
}

@Injectable({ providedIn: 'root' })
export class NavigationHistoryService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly auth = inject(AuthService);

  private readonly history: HistoryEntry[] = [];
  private isGoingBack = false;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        const url = event.urlAfterRedirects || event.url;
        if (url.split('?')[0].split('#')[0] === '/reset-password') return;
        const rawState = this.router.lastSuccessfulNavigation()?.extras?.state;
        const state =
          rawState && typeof rawState === 'object' ? (rawState as { [k: string]: unknown }) : undefined;

        if (this.isGoingBack) {
          this.isGoingBack = false;
          return;
        }

        const last = this.history[this.history.length - 1];
        if (!last || last.url !== url) {
          this.history.push({ url, state });
        }
      });
  }

  /** Whether there is a previous in-app route recorded in Router history. */
  canGoBack(): boolean {
    return this.history.length > 1;
  }

  /** Returns a read-only snapshot of the recorded in-app history stack. */
  getHistory(): readonly HistoryEntry[] {
    return [...this.history];
  }

  /**
   * Navigates to the previous in-app route (preserving query parameters and state),
   * or falls back safely to the appropriate default page for the current role/section.
   */
  goBack(fallbackOverride?: string): void {
    if (this.history.length > 1) {
      this.history.pop();
      const previous = this.history[this.history.length - 1];
      this.isGoingBack = true;

      const extras = previous.state !== undefined ? { state: previous.state } : undefined;
      void this.router
        .navigateByUrl(previous.url, extras)
        .then((navigated) => {
          if (!navigated) {
            this.isGoingBack = false;
          }
        })
        .catch(() => {
          this.isGoingBack = false;
        });
      return;
    }

    const currentUrl = this.router.url || this.location.path() || '/';
    const fallback = this.getFallbackUrl(currentUrl, fallbackOverride);
    void this.router.navigateByUrl(fallback);
  }

  /**
   * Resolves a safe default fallback route when no in-app navigation history exists.
   * Respects role-based guards so unauthenticated users are never redirected into guarded loops.
   */
  getFallbackUrl(currentUrl: string, fallbackOverride?: string): string {
    if (fallbackOverride) {
      return fallbackOverride;
    }

    const path = currentUrl.split('?')[0].split('#')[0] || '/';

    if (path.startsWith('/admin')) {
      if (path === '/admin/login' || !this.auth.isAdminSignedIn()) {
        return '/';
      }
      if (path === '/admin/dashboard') {
        return '/';
      }
      return '/admin/dashboard';
    }

    if (path.startsWith('/supplier')) {
      if (
        path === '/supplier/login' ||
        path === '/supplier/register' ||
        path === '/supplier/pending-approval' ||
        !this.auth.isApprovedSupplier()
      ) {
        return '/';
      }
      if (path === '/supplier/dashboard') {
        return '/';
      }
      return '/supplier/dashboard';
    }

    return '/';
  }
}
