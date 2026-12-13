import { createServiceClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth-guard";
import { sendWhatsApp } from "@/lib/twilio";

export const maxDuration = 10;
const TESTS_PER_DAY = 5;

/**
 * Fires a one-off WhatsApp test message to the calling user.
 * Requires whatsapp_status='active' (i.e. they completed the JOIN flow).
 */
export async function POST() {
  const guard = await requireUser();
  if (guard instanceof Response) return guard;
  const { user } = guard;

  const service = await createServiceClient();
  const { data, error } = await service
    .from("notification_subscriptions")
    .select("phone_e164, whatsapp_status, whatsapp_enabled")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    console.error("whatsapp/test:", error.message);
    return Response.json({ error: "lookup_failed" }, { status: 500 });
  }
  if (!data?.whatsapp_enabled || data.whatsapp_status !== "active" || !data.phone_e164) {
    return Response.json(
      {
        error: "not_active",
        message: "Complete the WhatsApp JOIN step first.",
      },
      { status: 400 },
    );
  }

  const { count, error: countError } = await service
    .from("notification_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("payload->>test", "true")
    .gte("sent_at", new Date(Date.now() - 86_400_000).toISOString());
  if (!countError && (count ?? 0) >= TESTS_PER_DAY) {
    return Response.json({ error: "too_many_tests", message: "That's enough tests for today. Try again tomorrow." }, { status: 429 });
  }
  // Counted before it is sent; `test` keeps it out of the nightly job's once-a-day check.
  const text = "Daily nudges will land here at 8pm IST. Reply STOP to opt out anytime.";
  const { error: logError } = await service.from("notification_log").insert({
    user_id: user.id,
    channel: "whatsapp",
    status: "queued",
    payload: { test: true, title: "Crave & Create test ✓", body: text },
  });
  if (countError || logError) {
    console.error("whatsapp/test: count:", (countError ?? logError)?.message);
    return Response.json({ error: "send_failed", message: "Couldn't send a test just now." }, { status: 500 });
  }

  const result = await sendWhatsApp(data.phone_e164, `Crave & Create test ✓ — ${text}`);

  if (!result.ok) {
    if (result.channelClosed) {
      // 24h window expired or recipient un-joined. Flip to pending so they re-join.
      await service
        .from("notification_subscriptions")
        .update({ whatsapp_status: "pending", updated_at: new Date().toISOString() })
        .eq("user_id", user.id);
      return Response.json(
        {
          error: "channel_closed",
          message: "WhatsApp session closed — please re-send the JOIN code from your phone.",
        },
        { status: 410 },
      );
    }
    return Response.json(
      { error: "send_failed", code: result.code, message: result.error },
      { status: 502 },
    );
  }

  return Response.json({ ok: true, sid: result.sid });
}
