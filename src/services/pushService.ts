import { getSupabaseBrowserClient } from '../lib/supabaseClient';

export interface VapidValidationResult {
  valid: boolean;
  reason?: string;
  bytes?: Uint8Array<ArrayBuffer>;
}

const BASE64URL_REGEX = /^[A-Za-z0-9\-_]+={0,2}$/;

function decodeBase64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  if (typeof atob === 'function') {
    const rawData = atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  // Fallback for Node test environments without global atob polyfill
  const buf = Buffer.from(base64, 'base64');
  const buffer = new ArrayBuffer(buf.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < buf.length; ++i) {
    outputArray[i] = buf[i];
  }
  return outputArray;
}

export function isPushSecureContext(): boolean {
  if (typeof window === 'undefined') return false;
  if ('isSecureContext' in window) {
    return Boolean(window.isSecureContext);
  }
  const win = window as Window;
  return win.location?.protocol === 'https:' || win.location?.hostname === 'localhost';
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    isPushSecureContext() &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const trimmed = base64String.trim();
  const padding = '='.repeat((4 - (trimmed.length % 4)) % 4);
  const base64 = (trimmed + padding).replace(/-/g, '+').replace(/_/g, '/');
  return decodeBase64ToBytes(base64);
}

/**
 * Validates an RFC 8292 base64url VAPID P-256 public key before calling PushManager.subscribe.
 * Ensures the key decodes cleanly to an uncompressed 65-byte EC point (leading byte 0x04).
 */
export function validateVapidPublicKey(vapidPublicKey: string | null | undefined): VapidValidationResult {
  const trimmed = typeof vapidPublicKey === 'string' ? vapidPublicKey.trim() : '';
  if (!trimmed) {
    return { valid: false, reason: 'VAPID public key is not configured.' };
  }

  if (!BASE64URL_REGEX.test(trimmed)) {
    return { valid: false, reason: 'VAPID public key contains invalid base64url characters.' };
  }

  try {
    const bytes = urlBase64ToUint8Array(trimmed);
    if (bytes.length !== 65 || bytes[0] !== 0x04) {
      return {
        valid: false,
        reason: 'VAPID public key is malformed (expected 65-byte uncompressed P-256 key).',
      };
    }
    return { valid: true, bytes };
  } catch {
    return { valid: false, reason: 'VAPID public key could not be decoded cleanly.' };
  }
}

export function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function getServiceWorkerRegistrationWithTimeout(
  timeoutMs: number = 10000
): Promise<ServiceWorkerRegistration> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error('Service worker activation timed out. Reload the page and try again.'));
      }, timeoutMs);
    });
    return await Promise.race([navigator.serviceWorker.ready, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export const pushService = {
  /**
   * Requests user permission for notifications without re-prompting if already denied.
   */
  async requestPermission(): Promise<NotificationPermission | 'unsupported'> {
    if (!isPushSupported()) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission === 'granted') return 'granted';
    try {
      return await Notification.requestPermission();
    } catch {
      return 'denied';
    }
  },

  /**
   * Retrieves the active browser PushSubscription, if any.
   */
  async getBrowserSubscription(): Promise<PushSubscription | null> {
    if (!isPushSupported()) return null;
    try {
      const reg = await getServiceWorkerRegistrationWithTimeout(6000);
      return await reg.pushManager.getSubscription();
    } catch {
      return null;
    }
  },

  /**
   * Subscribes the current device/browser to Web Push using the VAPID public key
   * and verifies server-side persistence in Supabase `push_subscriptions`.
   */
  async subscribe(
    userId: string,
    vapidPublicKey: string
  ): Promise<{ success: boolean; error: string | null }> {
    if (typeof window === 'undefined') {
      return { success: false, error: 'Web Push can only be enabled in a browser environment.' };
    }

    if (!isPushSecureContext()) {
      return { success: false, error: 'Web Push requires HTTPS (or localhost during development).' };
    }

    if (!isPushSupported()) {
      return { success: false, error: 'Web Push is not supported in this browser.' };
    }

    if (!userId) {
      return { success: false, error: 'Sign in is required to enable push notifications.' };
    }

    const vapidCheck = validateVapidPublicKey(vapidPublicKey);
    if (!vapidCheck.valid || !vapidCheck.bytes) {
      return { success: false, error: vapidCheck.reason || 'VAPID public key is invalid.' };
    }

    if (Notification.permission === 'denied') {
      return {
        success: false,
        error:
          'Notifications are blocked in your browser settings. Please allow notifications for this site and reload.',
      };
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return { success: false, error: 'Supabase client is not configured.' };
    }

    let createdNewSubscription = false;
    let subscription: PushSubscription | null = null;

    try {
      // 1. Request permission if not already granted
      const permission = await this.requestPermission();
      if (permission !== 'granted') {
        return {
          success: false,
          error: 'Notification permission was denied before subscribing.',
        };
      }

      // 2. Wait for active service worker and subscribe to PushManager
      const reg = await getServiceWorkerRegistrationWithTimeout();
      subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: vapidCheck.bytes,
        });
        createdNewSubscription = true;
      }

      // 3. Extract keys
      const p256dhKey = arrayBufferToBase64(subscription.getKey('p256dh'));
      const authKey = arrayBufferToBase64(subscription.getKey('auth'));

      if (!p256dhKey || !authKey) {
        if (createdNewSubscription) {
          await subscription.unsubscribe().catch(() => {});
        }
        return { success: false, error: 'Failed to extract browser push encryption keys.' };
      }

      // 4. Persist subscription in Supabase
      const { error: dbError } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: userId,
          endpoint: subscription.endpoint,
          p256dh_key: p256dhKey,
          auth_key: authKey,
          user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
        },
        { onConflict: 'user_id, endpoint' }
      );

      if (dbError) {
        if (createdNewSubscription) {
          await subscription.unsubscribe().catch(() => {});
        }
        return {
          success: false,
          error: `Could not save push subscription to server: ${dbError.message}`,
        };
      }

      return { success: true, error: null };
    } catch (err) {
      if (createdNewSubscription && subscription) {
        await subscription.unsubscribe().catch(() => {});
      }
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to subscribe to push notifications.',
      };
    }
  },

  /**
   * Unsubscribes the current device and removes the subscription from Supabase.
   */
  async unsubscribe(userId: string): Promise<{ success: boolean; error: string | null }> {
    if (!isPushSupported()) return { success: true, error: null };

    try {
      const reg = await getServiceWorkerRegistrationWithTimeout();
      const subscription = await reg.pushManager.getSubscription();

      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();

        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { error: dbError } = await supabase
            .from('push_subscriptions')
            .delete()
            .eq('endpoint', endpoint)
            .eq('user_id', userId);
          if (dbError) {
            return { success: false, error: dbError.message };
          }
        }
      }

      return { success: true, error: null };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to unsubscribe from push notifications',
      };
    }
  },

  /**
   * Checks subscription status across BOTH local browser PushManager and Supabase database.
   */
  async checkSubscriptionStatus(userId: string): Promise<{
    supported: boolean;
    permission: NotificationPermission | 'unsupported';
    isSubscribed: boolean;
    hasLocalOnlySubscription?: boolean;
  }> {
    if (!isPushSupported()) {
      return { supported: false, permission: 'unsupported', isSubscribed: false };
    }

    const permission = Notification.permission;
    if (permission !== 'granted') {
      return { supported: true, permission, isSubscribed: false };
    }

    const sub = await this.getBrowserSubscription();
    if (!sub) {
      return { supported: true, permission, isSubscribed: false };
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase || !userId) {
      return { supported: true, permission, isSubscribed: Boolean(sub) };
    }

    try {
      const { data: dbRow, error } = await supabase
        .from('push_subscriptions')
        .select('id')
        .eq('user_id', userId)
        .eq('endpoint', sub.endpoint)
        .maybeSingle();

      if (error || !dbRow) {
        return {
          supported: true,
          permission,
          isSubscribed: false,
          hasLocalOnlySubscription: true,
        };
      }

      return { supported: true, permission, isSubscribed: true };
    } catch {
      return { supported: true, permission, isSubscribed: Boolean(sub) };
    }
  },

  /**
   * Triggers a test push notification via Edge Function.
   */
  async sendTestNotification(): Promise<{ success: boolean; message: string; error: string | null }> {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return {
        success: false,
        message: '',
        error: 'Supabase client is not configured',
      };
    }

    try {
      const { data, error } = await supabase.functions.invoke('dispatch-task-reminders', {
        body: { test: true },
      });

      if (error) {
        let errorMessage = error.message || 'Failed to dispatch test notification';
        const context = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
        if (context && typeof context.json === 'function') {
          try {
            const payload = await context.json();
            if (payload?.error) errorMessage = payload.error;
          } catch {
            // Keep fallback error message
          }
        }
        return {
          success: false,
          message: '',
          error: errorMessage,
        };
      }

      return {
        success: Boolean(data?.success),
        message: data?.message || 'Test notification dispatched',
        error: data?.error || null,
      };
    } catch (err) {
      return {
        success: false,
        message: '',
        error: err instanceof Error ? err.message : 'Unexpected error invoking test push',
      };
    }
  },
};
