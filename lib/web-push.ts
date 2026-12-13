/**
 * Server-side web push helper. Wraps the web-push package with our VAPID
 * config and a single sendPush(subscription, payload) entry point.
 *
 * Read by /api/notifications/push/* routes and /api/cron/daily-nudge.
 */

import webpush, { type PushSubscription as VapidSubscription, type WebPushError } from "web-push";
import type { PushSubscriptionJSON } from "@/lib/types";

const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY ?? "";
const VAPID_SUBJECT = process.env.VAPID_SUBJECT ?? "mailto:noreply@example.com";

let configured = false;
function ensureConfigured() {
  if (configured) return;
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    throw new Error("Web push VAPID keys are not configured");
  }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
  configured = true;
}

// Where browsers' push subscriptions point: Chrome and most others, Firefox,
// Edge, Safari. A browser missing here is logged by the subscribe route.
const PUSH_HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)$/;

export function isPushService(endpoint: unknown): boolean {
  if (typeof endpoint !== "string" || !URL.canParse(endpoint)) return false;
  const u = new URL(endpoint);
  return u.protocol === "https:" && !u.port && !u.username && !u.password && PUSH_HOSTS.test(u.hostname);
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface SendPushResult {
  ok: boolean;
  /** True if the subscription is gone (404/410) and should be deleted from DB. */
  gone?: boolean;
  status?: number;
  error?: string;
}

export async function sendPush(
  subscription: PushSubscriptionJSON,
  payload: PushPayload,
): Promise<SendPushResult> {
  // Checked here as well as on subscribe: rows can be older than that check.
  if (!isPushService(subscription.endpoint)) return { ok: false, gone: true, error: "unknown_push_service" };
  try {
    ensureConfigured();
    await webpush.sendNotification(
      subscription as VapidSubscription,
      JSON.stringify(payload),
      // Drop the notification if not delivered within 24h; give up on a silent service after 10 s.
      { TTL: 24 * 60 * 60, timeout: 10_000 },
    );
    return { ok: true };
  } catch (e) {
    const err = e as WebPushError;
    const status = err.statusCode;
    // 404/410 mean the browser revoked the subscription — caller should delete.
    if (status === 404 || status === 410) {
      return { ok: false, gone: true, status };
    }
    return { ok: false, status, error: err.message };
  }
}
