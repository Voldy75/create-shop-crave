/**
 * Reads the current user's notification settings through the Supabase browser
 * client (RLS keeps it to their own row). Changes go through
 * /api/notifications/*: the browser may only clear this device's push details.
 */

import { createClient } from "@/lib/supabase/client";
import type { NotificationSubscription, WhatsAppStatus, PushSubscriptionJSON } from "@/lib/types";

interface Row {
  user_id: string;
  web_push_enabled: boolean;
  web_push_subscription: PushSubscriptionJSON | null;
  whatsapp_enabled: boolean;
  phone_e164: string | null;
  whatsapp_status: WhatsAppStatus;
  last_inbound_at: string | null;
  updated_at: string;
}

function rowToSub(r: Row): NotificationSubscription {
  return {
    userId: r.user_id,
    webPushEnabled: r.web_push_enabled,
    webPushSubscription: r.web_push_subscription,
    whatsappEnabled: r.whatsapp_enabled,
    phoneE164: r.phone_e164,
    whatsappStatus: r.whatsapp_status,
    lastInboundAt: r.last_inbound_at,
    updatedAt: r.updated_at,
  };
}

/** Fetch the current user's subscription row, or null if not yet created. */
export async function getMySubscription(): Promise<NotificationSubscription | null> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("notification_subscriptions")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error && error.code !== "PGRST116") {
    console.error("getMySubscription:", error.message);
    return null;
  }
  if (!data) return null;
  return rowToSub(data as Row);
}
