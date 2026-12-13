import { createServiceClient } from "@/lib/supabase/server";
import { validateTwilioSignature, whatsappCode } from "@/lib/twilio";

export const maxDuration = 10;

/**
 * Twilio inbound webhook for the WhatsApp Sandbox.
 *
 * Twilio sends application/x-www-form-urlencoded with fields like:
 *   From: "whatsapp:+919876543210"
 *   To:   "whatsapp:+14155238886"
 *   Body: "join silly-rabbit"  (or any subsequent user message)
 *
 * What we do, for every row saved with that phone (`From` minus prefix):
 *   - the user's own code from Settings → that row is 'active'; any other
 *     account holding the number loses it
 *   - "STOP" / "STOPALL" / "UNSUBSCRIBE" → nothing is sent to this number
 *   - "START" → a number that was active before STOP is active again
 *   - anything → bump last_inbound_at (refreshes the 24h send window)
 *
 * Always returns 200 with empty TwiML so Twilio doesn't retry. We respond with
 * an empty <Response/> to suppress the default auto-reply.
 */

const STOP_WORDS = new Set(["stop", "stopall", "unsubscribe", "cancel", "quit"]);
const TWIML_EMPTY = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
const TWIML_HEADERS = { "Content-Type": "text/xml" };

export async function POST(req: Request) {
  // Twilio sends form-encoded data; parse and validate signature.
  const formData = await req.formData();
  const params: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string") params[k] = v;
  }

  const signature = req.headers.get("x-twilio-signature");
  // The signed URL must match what's configured in the Twilio Console.
  // In Vercel, req.url is the deployed URL — same as what we'd configure.
  const valid = validateTwilioSignature(signature, req.url, params);
  if (!valid) {
    console.warn("webhook: invalid signature, dropping");
    return new Response(TWIML_EMPTY, { headers: TWIML_HEADERS });
  }

  const from = (params.From || "").replace(/^whatsapp:/, "").trim();
  const bodyText = (params.Body || "").trim();
  const bodyLower = bodyText.toLowerCase();
  if (!from) {
    return new Response(TWIML_EMPTY, { headers: TWIML_HEADERS });
  }

  const supabase = await createServiceClient();

  const now = new Date().toISOString();
  const onPhone = (patch: Record<string, unknown>) =>
    supabase.from("notification_subscriptions").update({ ...patch, updated_at: now }).eq("phone_e164", from);
  const failed = (step: string, error: { message: string } | null) => {
    if (error) console.error(`webhook ${step}:`, error.message);
    return !!error;
  };

  if (STOP_WORDS.has(bodyLower)) {
    // 'revoked' remembers the number was confirmed, so START can undo it.
    failed("stop", (await onPhone({ whatsapp_enabled: false, whatsapp_status: "revoked" }).in("whatsapp_status", ["active", "revoked"])).error);
    failed("stop", (await onPhone({ whatsapp_enabled: false, whatsapp_status: "none" }).eq("whatsapp_status", "pending")).error);
  } else if (bodyLower === "start") {
    failed("start", (await onPhone({ whatsapp_enabled: true, whatsapp_status: "active" }).eq("whatsapp_status", "revoked")).error);
  } else {
    const { data: pending, error } = await supabase
      .from("notification_subscriptions")
      .select("user_id")
      .eq("phone_e164", from)
      .eq("whatsapp_status", "pending");
    failed("lookup", error);
    const text = bodyText.toUpperCase().replace(/\s+/g, " ");
    const match = (pending ?? []).find((r) => {
      const code = whatsappCode(r.user_id as string, from);
      return !!code && text.includes(code);
    });
    if (match) {
      // One account per number: release the others first.
      const released = await onPhone({ whatsapp_enabled: false, whatsapp_status: "none" }).neq("user_id", match.user_id);
      if (!failed("release", released.error)) {
        failed("confirm", (await onPhone({ whatsapp_status: "active" }).eq("user_id", match.user_id)).error);
      }
    }
  }
  failed("touch", (await onPhone({ last_inbound_at: now })).error);

  return new Response(TWIML_EMPTY, { headers: TWIML_HEADERS });
}
