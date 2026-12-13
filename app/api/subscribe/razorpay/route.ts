import { getServerPartners } from "@/lib/feature-flags-server";
import Razorpay from "razorpay";
import { requireUser } from "@/lib/auth-guard";
import { getPassStatus } from "@/lib/account";
import { PRO_AMOUNT_INR } from "@/lib/subscription";

export async function POST() {
  const guard = await requireUser();
  if (guard instanceof Response) return guard;
  // Paywall switched off (pro_upgrade flag, lib/partners.ts): no checkout.
  if (!(await getServerPartners()).paywall) {
    return Response.json({ error: "Upgrades are not available right now" }, { status: 403 });
  }
  const { user } = guard;

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return Response.json({ error: "Razorpay not configured" }, { status: 500 });
  }

  // A Stripe subscription renews by itself: a pass on top would charge twice.
  const pass = await getPassStatus(user.id).catch(() => undefined);
  if (pass === undefined) return Response.json({ error: "Couldn't check your plan just now. Try again in a moment." }, { status: 503 });
  if (pass?.recurring) return Response.json({ error: "You already have meshi+" }, { status: 409 });

  const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

  const order = await razorpay.orders.create({
    amount: PRO_AMOUNT_INR,
    currency: "INR",
    payment_capture: true,
    notes: { user_id: user.id, email: user.email ?? "" },
  });

  return Response.json({
    orderId: order.id,
    amount: PRO_AMOUNT_INR,
    currency: "INR",
    keyId,
    userName: user.user_metadata?.full_name ?? "",
    userEmail: user.email ?? "",
  });
}
