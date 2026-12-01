// src/features/settings/googleCalendarOAuthHelpers.ts
// Pure helpers for Google Calendar OAuth callback error mapping and stuck-state recovery.

export type GoogleOAuthFlowState = 'idle' | 'starting_auth' | 'redirecting' | 'verifying';

export const OAUTH_PENDING_STORAGE_KEY = 'mwp_google_oauth_pending_v1';
export const OAUTH_PENDING_MAX_AGE_MS = 10 * 60 * 1000;

export interface PendingOAuthAttempt {
  startedAt: number;
  origin?: string;
}

export function mapOAuthCallbackErrorMessage(rawError: string): string {
  let decoded = rawError;
  try {
    decoded = decodeURIComponent(rawError);
  } catch {
    decoded = rawError;
  }

  switch (decoded) {
    case 'access_denied':
      return 'Google authorization was cancelled before permission was granted. Click Connect Google Calendar whenever you want to try again.';
    case 'missing_calendar_scope':
      return 'Google Calendar event permission was not granted during sign-in. Please allow Google Calendar events access so your scheduled tasks can sync.';
    case 'missing_refresh_token':
      return 'Google did not provide a long-lived refresh token. Please click Connect Google Calendar again and approve offline access on the consent screen.';
    case 'invalid_or_expired_state':
      return 'Your Google authorization session expired or did not match this browser session. Please click Connect Google Calendar to try again.';
    case 'missing_code_or_state':
      return 'Google returned an incomplete authorization response. Please try connecting again.';
    case 'server_oauth_not_configured':
      return 'Google OAuth credentials are not configured on the backend server.';
    case 'token_exchange_failed':
    case 'token_storage_failed':
    case 'connection_persistence_failed':
      return 'Google authorization succeeded, but the server could not finish saving your connection. Please try again.';
    default:
      return `OAuth callback error: ${decoded}`;
  }
}

export function writePendingOAuthAttempt(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  origin?: string,
  nowMs: number = Date.now()
): void {
  if (!storage) return;
  try {
    const payload: PendingOAuthAttempt = {
      startedAt: nowMs,
      ...(origin ? { origin } : {}),
    };
    storage.setItem(OAUTH_PENDING_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function readPendingOAuthAttempt(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  nowMs: number = Date.now()
): PendingOAuthAttempt | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(OAUTH_PENDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingOAuthAttempt>;
    if (typeof parsed.startedAt !== 'number' || !Number.isFinite(parsed.startedAt)) {
      return null;
    }
    if (nowMs - parsed.startedAt > OAUTH_PENDING_MAX_AGE_MS || nowMs < parsed.startedAt) {
      return null;
    }
    return {
      startedAt: parsed.startedAt,
      ...(typeof parsed.origin === 'string' ? { origin: parsed.origin } : {}),
    };
  } catch {
    return null;
  }
}

export function clearPendingOAuthAttempt(
  storage: Pick<Storage, 'removeItem'> | null | undefined
): void {
  if (!storage) return;
  try {
    storage.removeItem(OAUTH_PENDING_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
