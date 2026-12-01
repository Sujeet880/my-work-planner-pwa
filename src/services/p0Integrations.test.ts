// src/services/p0Integrations.test.ts
// Regression tests covering P0 Web Push, Google OAuth origin binding & state recovery,
// Google Calendar RFC 2938 base32hex event ID compliance, and SW callback bypass rules.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateVapidPublicKey, urlBase64ToUint8Array } from './pushService';
import {
  mapOAuthCallbackErrorMessage,
  readPendingOAuthAttempt,
  writePendingOAuthAttempt,
  clearPendingOAuthAttempt,
  OAUTH_PENDING_STORAGE_KEY,
  OAUTH_PENDING_MAX_AGE_MS,
} from '../features/settings/googleCalendarOAuthHelpers';
import { createOAuthState, verifyOAuthState } from '../../supabase/functions/_shared/crypto.ts';
import {
  buildDeterministicGoogleEventId,
  isValidGoogleEventId,
  parseDeferredTaskIds,
} from '../../supabase/functions/_shared/google.ts';
import {
  PRODUCTION_APP_ORIGIN,
  buildOAuthCallbackRedirectUrl,
  constantTimeEqual,
  getCorsHeaders,
  getSafeProductionFallbackOrigin,
  resolveAllowedOrigin,
  resolveInitiatingAppOrigin,
} from '../../supabase/functions/_shared/cors.ts';

function makeValidP256VapidBase64Url(): string {
  const bytes = new Uint8Array(65);
  bytes[0] = 0x04; // Uncompressed P-256 point tag
  for (let i = 1; i < 65; i++) {
    bytes[i] = (i * 17) & 0xff;
  }
  const base64 = Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('P0 Issue A — Web Push VAPID Validation & Key Decoding', () => {
  it('accepts a valid 65-byte uncompressed P-256 base64url VAPID public key', () => {
    const sampleKey = makeValidP256VapidBase64Url();
    const res = validateVapidPublicKey(sampleKey);
    assert.equal(res.valid, true);
    assert.ok(res.bytes);
    assert.equal(res.bytes?.length, 65);
    assert.equal(res.bytes?.[0], 0x04);
    assert.deepEqual(urlBase64ToUint8Array(sampleKey), res.bytes);
  });

  it('rejects empty, whitespace-only, non-base64url, or wrong-length VAPID keys', () => {
    assert.equal(validateVapidPublicKey('').valid, false);
    assert.equal(validateVapidPublicKey('   ').valid, false);
    assert.equal(validateVapidPublicKey(undefined).valid, false);
    assert.equal(validateVapidPublicKey('not valid key!@#').valid, false);

    // Valid base64url, wrong length (32 bytes)
    const shortKey = Buffer.alloc(32, 0x04).toString('base64url');
    assert.equal(validateVapidPublicKey(shortKey).valid, false);

    // Valid 65 bytes, wrong leading byte (0x02 instead of 0x04)
    const wrongTag = new Uint8Array(65);
    wrongTag[0] = 0x02;
    assert.equal(validateVapidPublicKey(Buffer.from(wrongTag).toString('base64url')).valid, false);
  });

  it('validates local .env.local VAPID key without printing raw secret', () => {
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf-8');
      const match = content.match(/^VITE_VAPID_PUBLIC_KEY=(?:"([^"]*)"|'([^']*)'|([^\s#]+))/m);
      const val = match?.[1] ?? match?.[2] ?? match?.[3] ?? '';
      if (val) {
        const res = validateVapidPublicKey(val);
        assert.equal(res.valid, true, 'Local VITE_VAPID_PUBLIC_KEY must decode to valid 65-byte P-256 key');
      }
    }
  });
});

describe('P0 Issue B & C — OAuth Return Origin Allowlist, State Binding & Recovery', () => {
  const secret = 'test-oauth-state-encryption-secret-32chars';

  it('allows only exact allowlisted origins and rejects subdomain/suffix spoofing or open redirects', () => {
    assert.equal(resolveAllowedOrigin('https://my-work-planner-pwa.vercel.app'), PRODUCTION_APP_ORIGIN);
    assert.equal(resolveAllowedOrigin('https://my-work-planner-pwa.vercel.app/settings/google-calendar'), PRODUCTION_APP_ORIGIN);
    assert.equal(resolveAllowedOrigin('http://localhost:3000'), 'http://localhost:3000');

    // Bypass attempts must be rejected
    assert.equal(resolveAllowedOrigin('https://my-work-planner-pwa.vercel.app.evil.com'), null);
    assert.equal(resolveAllowedOrigin('https://evil.com/https://my-work-planner-pwa.vercel.app'), null);
    assert.equal(resolveAllowedOrigin('javascript:alert(1)'), null);
    assert.equal(resolveAllowedOrigin('https://user:pass@my-work-planner-pwa.vercel.app'), null);

    // Extra origins via ALLOWED_APP_ORIGINS env work when explicitly allowlisted
    assert.equal(
      resolveAllowedOrigin('https://custom.workplanner.example', {
        ALLOWED_APP_ORIGINS: 'https://custom.workplanner.example',
      }),
      'https://custom.workplanner.example'
    );
  });

  it('prevents shared-backend APP_BASE_URL=http://localhost:3000 from stealing production fallback', () => {
    assert.equal(
      getSafeProductionFallbackOrigin('http://localhost:3000'),
      PRODUCTION_APP_ORIGIN
    );
    assert.equal(
      resolveInitiatingAppOrigin({
        returnOrigin: null,
        requestOrigin: null,
        referer: null,
        configuredAppBaseUrl: 'http://localhost:3000',
      }),
      PRODUCTION_APP_ORIGIN
    );
  });

  it('binds initiating returnOrigin strictly when valid, preserving both prod PWA and local dev flows', async () => {
    const prodOrigin = resolveInitiatingAppOrigin({
      returnOrigin: 'https://my-work-planner-pwa.vercel.app',
      requestOrigin: 'https://my-work-planner-pwa.vercel.app',
      configuredAppBaseUrl: 'http://localhost:3000',
    });
    assert.equal(prodOrigin, 'https://my-work-planner-pwa.vercel.app');

    const localOrigin = resolveInitiatingAppOrigin({
      returnOrigin: 'http://localhost:3000',
      requestOrigin: 'http://localhost:3000',
      configuredAppBaseUrl: 'http://localhost:3000',
    });
    assert.equal(localOrigin, 'http://localhost:3000');

    // Untrusted returnOrigin in request body is ignored in favor of trusted fallback
    const spoofedAttempt = resolveInitiatingAppOrigin({
      returnOrigin: 'https://attacker.evil.com',
      requestOrigin: null,
      referer: null,
      configuredAppBaseUrl: 'http://localhost:3000',
    });
    assert.equal(spoofedAttempt, PRODUCTION_APP_ORIGIN);

    const encryptedState = await createOAuthState('user-123', secret, prodOrigin);
    const verified = await verifyOAuthState(encryptedState, secret);
    assert.equal(verified?.userId, 'user-123');
    assert.equal(verified?.returnOrigin, 'https://my-work-planner-pwa.vercel.app');

    assert.equal(
      buildOAuthCallbackRedirectUrl(verified!.returnOrigin!, { connected: 'true' }),
      'https://my-work-planner-pwa.vercel.app/settings/google-calendar?connected=true'
    );
  });

  it('generates request-scoped CORS headers without wildcard * and constant-time secret comparison', () => {
    const prodHeaders = getCorsHeaders(
      new Request('https://example.supabase.co/functions/v1/test', {
        headers: { Origin: PRODUCTION_APP_ORIGIN },
      })
    );
    assert.equal(prodHeaders['Access-Control-Allow-Origin'], PRODUCTION_APP_ORIGIN);

    const blockedHeaders = getCorsHeaders(
      new Request('https://example.supabase.co/functions/v1/test', {
        headers: { Origin: 'https://evil.example' },
      })
    );
    assert.equal(blockedHeaders['Access-Control-Allow-Origin'], undefined);

    assert.equal(constantTimeEqual('abc-secret', 'abc-secret'), true);
    assert.equal(constantTimeEqual('abc-secret', 'abc-secrex'), false);
    assert.equal(constantTimeEqual('', ''), false);
  });

  it('maps Google OAuth error codes cleanly and clears/recovers stale pending OAuth markers', () => {
    assert.match(mapOAuthCallbackErrorMessage('access_denied'), /cancelled/i);
    assert.match(mapOAuthCallbackErrorMessage('missing_calendar_scope'), /permission was not granted/i);
    assert.match(mapOAuthCallbackErrorMessage('missing_refresh_token'), /refresh token/i);

    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    const now = 1_700_000_000_000;
    writePendingOAuthAttempt(mockStorage, PRODUCTION_APP_ORIGIN, now);
    assert.ok(store.has(OAUTH_PENDING_STORAGE_KEY));
    assert.equal(readPendingOAuthAttempt(mockStorage, now + 5000)?.origin, PRODUCTION_APP_ORIGIN);

    // Expired marker is ignored
    assert.equal(readPendingOAuthAttempt(mockStorage, now + OAUTH_PENDING_MAX_AGE_MS + 1), null);

    clearPendingOAuthAttempt(mockStorage);
    assert.equal(readPendingOAuthAttempt(mockStorage, now + 1000), null);
  });
});

describe('P0 Issue D — Google Calendar RFC 2938 Base32hex Event IDs', () => {
  it('replaces invalid mwp prefix (w not in a-v) with compliant m0p base32hex IDs', () => {
    const sampleTaskIds = [
      'a8f5f167-f44f-4964-e6c9-98dee827110c',
      '00000000-0000-0000-0000-000000000001',
      'ffffffff-ffff-4fff-bfff-ffffffffffff',
    ];

    // Confirm legacy `mwp...` ID fails RFC 2938 base32hex check
    assert.equal(isValidGoogleEventId('mwp' + sampleTaskIds[0].replace(/-/g, '')), false);

    for (const id of sampleTaskIds) {
      const eventId = buildDeterministicGoogleEventId(id);
      assert.ok(isValidGoogleEventId(eventId), `Expected ${eventId} to match ^[a-v0-9]{5,1024}$`);
      assert.ok(eventId.startsWith('m0p'));
      assert.equal(eventId.length, 35);
      // Verify determinism
      assert.equal(buildDeterministicGoogleEventId(id), eventId);
    }
  });
});

describe('P0 Issue F — Service Worker Callback Navigation & Secret Safety', () => {
  it('verifies sw.js bypasses Google OAuth callback query URLs and Supabase API paths', () => {
    const sw = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf-8');
    assert.ok(sw.includes("const CACHE_NAME = 'mwp-shell-v6'"));
    assert.ok(sw.includes("url.pathname.startsWith('/functions/')"));
    assert.ok(sw.includes("url.pathname.startsWith('/rest/')"));
    assert.ok(sw.includes("url.pathname.startsWith('/settings/google-calendar')"));
    assert.ok(sw.includes("url.searchParams.has('connected')"));
    assert.ok(sw.includes("url.searchParams.has('error')"));
  });

  it('verifies Edge Functions do not retain hardcoded encryption key fallback or atob role forgery', () => {
    const authFn = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/google-calendar-auth/index.ts'),
      'utf-8'
    );
    const syncFn = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/google-calendar-sync/index.ts'),
      'utf-8'
    );
    const pushFn = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/dispatch-task-reminders/index.ts'),
      'utf-8'
    );

    assert.equal(authFn.includes('default-fallback-key-for-my-work-planner-32'), false);
    assert.equal(syncFn.includes('default-fallback-key-for-my-work-planner-32'), false);
    assert.equal(syncFn.includes("payload.role === 'service_role'"), false);
    assert.ok(pushFn.includes('isServiceOrCronAuthorized'));
    assert.ok(pushFn.includes(".eq('status', 'scheduled')"));
  });

  it('parses deferred backlog task IDs safely and verifies cron script & privacy route hygiene', () => {
    const deferred = parseDeferredTaskIds(
      ' 7C807B0E-FEBB-4D62-A8BF-DFADF1B42953 , fd2d1ad5-ce06-4a84-97a9-5a4634ae83a5 '
    );
    assert.equal(deferred.has('7c807b0e-febb-4d62-a8bf-dfadf1b42953'), true);
    assert.equal(deferred.has('fd2d1ad5-ce06-4a84-97a9-5a4634ae83a5'), true);
    assert.equal(parseDeferredTaskIds(undefined).size, 0);

    const cronSql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/ops/schedule_task_reminders_cron.sql'),
      'utf-8'
    );
    assert.ok(cronSql.includes('cron.unschedule'));
    assert.ok(cronSql.includes('vault.decrypted_secrets'));
    assert.ok(cronSql.includes('x-cron-secret'));
    assert.equal(/sb_secret|eyJhbGci/i.test(cronSql), false);

    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    assert.ok(appSource.includes('path="/privacy"'));
  });
});
