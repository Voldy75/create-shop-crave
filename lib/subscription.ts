import type Stripe from "stripe";
import { createServiceClient } from "@/lib/supabase/server";

export const PRO_AMOUNT_INR = 74900; // ₹749 in paise
const PASS_DAYS = 31;

/**
 * When the pass bought by this Razorpay payment ends, or null if the payment
 * does not buy this user a pass. Counted from the payment's own date, so
 * checking the same payment again always gives the same answer.
 */
export function razorpayPassEnd(
  userId: string,
  order: { id: string; amount: number | string; currency: string; notes?: Record<string, string | number> },
  payment: {
    order_id?: string | null;
    amount: number | string;
    currency: string;
    status: string;
    amount_refunded?: number | null;
    created_at: number;
  }
): Date | null {
  const paid =
    payment.order_id === order.id &&
    payment.status === "captured" &&
    !payment.amount_refunded &&
    payment.currency === "INR" &&
    // A fee charged to the customer is added on top of the order amount.
    Number(payment.amount) >= PRO_AMOUNT_INR;
  if (!paid || order.notes?.user_id !== userId || order.currency !== "INR" || Number(order.amount) !== PRO_AMOUNT_INR) return null;
  const end = new Date((payment.created_at + PASS_DAYS * 86_400) * 1000);
  return end > new Date() ? end : null;
}

export async function isProUser(userId: string): Promise<boolean> {
  const supabase = await createServiceClient();
  const { data, error } = await supabase.rpc("is_pro_user", { p_user_id: userId });
  if (error) {
    console.error("Pro check error:", error.message);
    return false;
  }
  return data === true;
}

export async function grantProAccess(
  userId: string,
  provider: "razorpay" | "stripe",
  opts: {
    providerSubscriptionId?: string;
    providerCustomerId?: string;
    currentPeriodEnd?: Date;
  } = {}
): Promise<void> {
  const supabase = await createServiceClient();
  const { error } = await supabase.from("pro_subscriptions").upsert(
    {
      user_id: userId,
      provider,
      status: "active",
      provider_subscription_id: opts.providerSubscriptionId ?? null,
      // Left as it is when not given: the Stripe customer must stay known after
      // a Razorpay purchase, so account deletion can still stop its billing.
      ...(opts.providerCustomerId ? { provider_customer_id: opts.providerCustomerId } : {}),
      current_period_end: opts.currentPeriodEnd?.toISOString() ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (error) {
    console.error("Grant pro access error:", error.message);
    throw new GrantError(error.code === "23503");
  }
}

export class GrantError extends Error {
  /** userGone: the account was deleted before the payment reached us. */
  constructor(public userGone: boolean) {
    super("Failed to grant pro access");
  }
}

/** Make our row match a Stripe subscription as Stripe reports it right now. */
export async function syncStripeSubscription(userId: string, sub: Stripe.Subscription): Promise<void> {
  if (sub.status === "active" || sub.status === "trialing") {
    const periodEnd = sub.items.data[0]?.current_period_end;
    if (!periodEnd) throw new Error(`Stripe subscription ${sub.id} has no billing period`);
    return grantProAccess(userId, "stripe", {
      providerSubscriptionId: sub.id,
      providerCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      currentPeriodEnd: new Date(periodEnd * 1000),
    });
  }
  // Ended or unpaid. Only this subscription's own row: the user may have a newer pass.
  const supabase = await createServiceClient();
  const { error } = await supabase
    .from("pro_subscriptions")
    .update({ status: sub.status === "past_due" ? "past_due" : "cancelled", updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("provider_subscription_id", sub.id);
  if (error) throw new Error(`Subscription update failed: ${error.message}`);
}
