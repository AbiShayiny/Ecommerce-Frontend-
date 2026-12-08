export interface ResetLink { email: string; token: string; }
let pending: ResetLink | null = null;

/** Scrub an incoming email link before Angular routing can record its query string. */
export function captureResetLink(location: Pick<Location, 'pathname' | 'search'>, history: Pick<History, 'replaceState' | 'state'>): void {
  if (location.pathname !== '/reset-password') return;
  const query = location.search;
  history.replaceState(history.state, '', location.pathname);
  pending = null;
  if (/%(?![0-9a-f]{2})/i.test(query)) return;
  const params = new URLSearchParams(query);
  const emails = params.getAll('email'), tokens = params.getAll('token');
  if (emails.length !== 1 || tokens.length !== 1) return;
  if (!emails[0] || !tokens[0] || tokens[0].length > 4096 || !tokens[0].trim()) return;
  pending = { email: emails[0], token: tokens[0] };
}
export function takeResetLink(): ResetLink | null { const result = pending; pending = null; return result; }

export function validResetEmail(value: string): boolean {
  return value.length <= 256 && /^[^\s@<>]+@[^\s@<>]+$/.test(value);
}
