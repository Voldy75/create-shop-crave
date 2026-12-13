import crypto from "crypto";
import Razorpay from "razorpay";
import { requireUser } from "@/lib/auth-guard";
import { getPassStatus } from "@/lib/account";
import { grantProAccess, razorpayPassEnd } from "@/lib/subscription";
import { readJsonObject } from "@/lib/bo/guard";

export async function POST(req: Request) {
  const guard = await requireUser();
  if (guard instanceof Response) return guard;
  const { user } = guard;

  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = (await readJsonObject(req)) ?? {};
  if (typeof orderId !== "string" || typeof paymentId !== "string" || typeof signature !== "string" || !orderId || !paymentId) {
    return Response.json({ error: "Missing payment fields" }, { status: 400 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return Response.json({ error: "Razorpay not configured" }, { status: 500 });
  }

  const expected = Buffer.from(crypto.createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex"));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return Response.json({ error: "Invalid payment signature" }, { status: 400 });
  }

  try {
    // The signature only says the payment exists. Who paid, how much and when
    // come from Razorpay itself.
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.fetch(orderId);
    let payment = await razorpay.payments.fetch(paymentId);
    if (payment.status === "authorized" && payment.order_id === orderId) {
      // Auto-capture may not have run yet; if it wins the race, read the result.
      payment = await razorpay.payments.capture(paymentId, payment.amount, payment.currency).catch(() => razorpay.payments.fetch(paymentId));
    }

    const end = razorpayPassEnd(user.id, { ...order, notes: order.notes as Record<string, string | number> | undefined }, payment);
    if (!end) return Response.json({ error: "This payment can't be used for meshi+" }, { status: 400 });

    // Never shorten a pass that already runs longer.
    const pass = await getPassStatus(user.id);
    const covered = pass && (!pass.endsAt || new Date(pass.endsAt) >= end);
    if (!covered) {
      await grantProAccess(user.id, "razorpay", { providerSubscriptionId: paymentId, currentPeriodEnd: end });
    }
    return Response.json({ success: true });
  } catch (e) {
    console.error("razorpay verify failed:", paymentId, e instanceof Error ? e.message : e);
    return Response.json({ error: "Couldn't confirm the payment right now" }, { status: 502 });
  }
}
