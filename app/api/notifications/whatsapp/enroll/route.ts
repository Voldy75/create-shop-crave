import { createServiceClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth-guard";
import { readJsonObject } from "@/lib/bo/guard";
import { TWILIO_FROM, TWILIO_JOIN_CODE, whatsappCode } from "@/lib/twilio";

export const maxDuration = 10;

function normalizeE164(input: string, defaultCountryCode = "91"): string | null {
  const digits = input.replace(/\D+/g, "");
  if (digits.length === 0 || digits.length > 15) return null;
  if (digits.length >= 11) return `+${digits}`;
  if (digits.length === 10) return `+${defaultCountryCode}${digits}`;
  return null;
}

/**
 * Turn WhatsApp on for the current user. Body: { phone } to set a number, or
 * {} to use the one already saved (none saved: the screen asks for it next).
 *
 * A number gets messages only once its owner has texted us this user's own
 * code from it (the webhook checks). Until then the status is 'pending' and
 * the response says what to text. A number already confirmed stays confirmed.
 */
export async function POST(req: Request) {
  const guard = await requireUser();
  if (guard instanceof Response) return guard;
  const { user } = guard;

  const body = await readJsonObject(req);
  if (!body) return Response.json({ error: "invalid_body" }, { status: 400 });
  const given = body.phone === undefined ? null : normalizeE164(String(body.phone));
  if (body.phone !== undefined && !given) {
    return Response.json(
      { error: "invalid_phone", message: "Enter a 10-digit number or include country code." },
      { status: 400 },
    );
  }

  const service = await createServiceClient();
  const { data: row, error: readError } = await service
    .from("notification_subscriptions")
    .select("phone_e164, whatsapp_status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) {
    console.error("whatsapp/enroll:", readError.message);
    return Response.json({ error: "lookup_failed", message: "Couldn't turn WhatsApp on. Try again." }, { status: 500 });
  }

  const phone = given ?? (row?.phone_e164 as string | null | undefined) ?? null;
  const confirmed = !!phone && row?.phone_e164 === phone && row.whatsapp_status === "active";
  const code = phone && !confirmed ? whatsappCode(user.id, phone) : null;
  if (phone && !confirmed && !code) {
    return Response.json({ error: "not_configured", message: "WhatsApp isn't available right now." }, { status: 503 });
  }

  const { error } = await service
    .from("notification_subscriptions")
    .upsert(
      {
        user_id: user.id,
        whatsapp_enabled: true,
        ...(code ? { whatsapp_status: "pending", phone_e164: phone } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
  if (error) {
    console.error("whatsapp/enroll:", error.message);
    return Response.json({ error: "persist_failed", message: "Couldn't turn WhatsApp on. Try again." }, { status: 500 });
  }

  return Response.json({
    ok: true,
    phone,
    ...(code
      ? {
          joinInstructions: {
            to: TWILIO_FROM.replace(/^whatsapp:/, ""), // e.g. "+14155238886"
            // Only Twilio's shared sandbox number needs its own message first.
            join: TWILIO_JOIN_CODE ? `join ${TWILIO_JOIN_CODE}` : null,
            code,
          },
        }
      : {}),
  });
}
