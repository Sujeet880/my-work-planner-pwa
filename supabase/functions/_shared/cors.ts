// supabase/functions/_shared/cors.ts
// Origin-allowlisted CORS, OAuth redirect validation, and Edge Function security utilities.

export const PRODUCTION_APP_ORIGIN = 'https://my-work-planner-pwa.vercel.app';

const DEFAULT_ALLOWED_ORIGINS = [
  PRODUCTION_APP_ORIGIN,
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:4173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:4173',
];

function readEnv(key: string, envOverride?: Record<string, string | undefined>): string | undefined {
  if (envOverride && key in envOverride) {
    return envOverride[key];
  }
  const denoGlobal = (globalThis as { Deno?: { env?: { get?: (name: string) => string | undefined } } }).Deno;
  return denoGlobal?.env?.get?.(key);
}

function getAllowedOriginsSet(envOverride?: Record<string, string | undefined>): Set<string> {
  const allowed = new Set<string>(DEFAULT_ALLOWED_ORIGINS);

  const configuredAppBase = readEnv('APP_BASE_URL', envOverride)?.trim();
  if (configuredAppBase) {
    try {
      const parsed = new URL(configuredAppBase);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        allowed.add(parsed.origin);
      }
    } catch {
      // Ignore malformed APP_BASE_URL
    }
  }

  const configuredList = readEnv('ALLOWED_APP_ORIGINS', envOverride)?.trim();
  if (configuredList) {
    for (const item of configuredList.split(',')) {
      const trimmed = item.trim();
      if (!trimmed) continue;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          allowed.add(parsed.origin);
        }
      } catch {
        // Ignore malformed allowlist entry
      }
    }
  }

  return allowed;
}

const BASE_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Vary': 'Origin',
};

/**
 * Legacy constant retained only for untouched functions; P0 functions must use getCorsHeaders(req).
 */
export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

/**
 * Resolves a trusted origin if and only if the parsed URL.origin matches the exact allowlist.
 * Prevents open redirects and substring bypasses such as `https://my-work-planner-pwa.vercel.app.evil.com`.
 */
export function resolveAllowedOrigin(
  originOrUrl: string | null | undefined,
  envOverride?: Record<string, string | undefined>
): string | null {
  if (!originOrUrl || typeof originOrUrl !== 'string') return null;
  let parsed: URL;
  try {
    parsed = new URL(originOrUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  // Reject URLs carrying embedded credentials
  if (parsed.username || parsed.password) {
    return null;
  }

  const allowed = getAllowedOriginsSet(envOverride);
  return allowed.has(parsed.origin) ? parsed.origin : null;
}

/**
 * Returns request-scoped CORS headers without permissive wildcards (`*`).
 */
export function getCorsHeaders(
  req: Request,
  envOverride?: Record<string, string | undefined>
): Record<string, string> {
  const allowedOrigin = resolveAllowedOrigin(req.headers.get('Origin'), envOverride);
  if (!allowedOrigin) {
    return { ...BASE_CORS_HEADERS };
  }
  return {
    ...BASE_CORS_HEADERS,
    'Access-Control-Allow-Origin': allowedOrigin,
  };
}

/**
 * Returns a non-localhost production fallback origin when no request-bound origin is present.
 * Prevents shared-backend localhost APP_BASE_URL secrets from redirecting production users to localhost.
 */
export function getSafeProductionFallbackOrigin(
  configuredAppBaseUrl?: string | null,
  envOverride?: Record<string, string | undefined>
): string {
  const allowedConfigured = resolveAllowedOrigin(configuredAppBaseUrl, envOverride);
  if (allowedConfigured) {
    try {
      const parsed = new URL(allowedConfigured);
      const isLocalHost =
        parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname.endsWith('.local');
      if (!isLocalHost) {
        return allowedConfigured;
      }
    } catch {
      // Fall back to canonical production origin
    }
  }
  return PRODUCTION_APP_ORIGIN;
}

/**
 * Resolves the canonical app origin for OAuth initiation or callback redirect.
 * Prefers an explicitly allowlisted returnOrigin/Origin/Referer; falls back safely to production.
 */
export function resolveInitiatingAppOrigin(options: {
  returnOrigin?: string | null;
  requestOrigin?: string | null;
  referer?: string | null;
  configuredAppBaseUrl?: string | null;
  envOverride?: Record<string, string | undefined>;
}): string {
  const candidates = [options.returnOrigin, options.requestOrigin, options.referer];
  for (const candidate of candidates) {
    const resolved = resolveAllowedOrigin(candidate, options.envOverride);
    if (resolved) {
      return resolved;
    }
  }
  return getSafeProductionFallbackOrigin(options.configuredAppBaseUrl, options.envOverride);
}

/**
 * Resolves the canonical application base URL from a verified Origin/Referer header
 * or falls back safely to the configured production URL.
 */
export function resolveAllowedAppBaseUrl(
  req: Request,
  fallbackBaseUrl: string,
  envOverride?: Record<string, string | undefined>
): string {
  return resolveInitiatingAppOrigin({
    requestOrigin: req.headers.get('Origin'),
    referer: req.headers.get('Referer'),
    configuredAppBaseUrl: fallbackBaseUrl,
    envOverride,
  });
}

/**
 * Builds an allowlisted redirect URL to `/settings/google-calendar` with explicit search params.
 */
export function buildOAuthCallbackRedirectUrl(
  targetOrigin: string,
  params: Record<string, string>,
  envOverride?: Record<string, string | undefined>
): string {
  const safeOrigin =
    resolveAllowedOrigin(targetOrigin, envOverride) ||
    getSafeProductionFallbackOrigin(readEnv('APP_BASE_URL', envOverride), envOverride);

  const redirectUrl = new URL('/settings/google-calendar', safeOrigin);
  for (const [key, value] of Object.entries(params)) {
    redirectUrl.searchParams.set(key, value);
  }
  return redirectUrl.toString();
}

/**
 * Constant-time string comparison for bearer/cron secret validation.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  const enc = new TextEncoder();
  const bytesA = enc.encode(a);
  const bytesB = enc.encode(b);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

/**
 * Escapes HTML special characters before interpolating user data into email templates.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
