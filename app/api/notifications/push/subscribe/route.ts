import { createServiceClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth-guard";
import { isPushService } from "@/lib/web-push";
import type { PushSubscriptionJSON } from "@/lib/types";

export const maxDuration = 10;

interface Body {
  subscription: PushSubscriptionJSON;
}

/**
 * Persists a browser PushSubscription for the current user.
 * The Settings UI calls this after navigator.serviceWorker.pushManager.subscribe().
 */
export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  if (!body.subscription?.endpoint || !body.subscription?.keys?.p256dh || !body.subscription?.keys?.auth) {
    return Response.json({ error: "invalid_subscription" }, { status: 400 });
  }
  if (!isPushService(body.subscription.endpoint)) {
    console.warn("push/subscribe: unknown push service:", String(body.subscription.endpoint).slice(0, 60));
    return Response.json({ error: "unsupported_push_service" }, { status: 400 });
  }

  const guard = await requireUser();
  if (guard instanceof Response) return guard;
  const { user } = guard;

  // This device now belongs to this user: stop sending it anyone else's.
  const service = await createServiceClient();
  const { error: releaseError } = await service
    .from("notification_subscriptions")
    .update({ web_push_enabled: false, web_push_subscription: null, updated_at: new Date().toISOString() })
    .eq("web_push_subscription->>endpoint", body.subscription.endpoint)
    .neq("user_id", user.id);
  if (releaseError) {
    console.error("push/subscribe: release:", releaseError.message);
    return Response.json({ error: "persist_failed" }, { status: 500 });
  }

  const { error } = await service
    .from("notification_subscriptions")
    .upsert(
      {
        user_id: user.id,
        web_push_enabled: true,
        web_push_subscription: body.subscription,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
  if (error) {
    console.error("push/subscribe:", error.message);
    return Response.json({ error: "persist_failed" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
