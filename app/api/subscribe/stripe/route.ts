import { getServerPartners } from "@/lib/feature-flags-server";
import Stripe from "stripe";
import { requireUser } from "@/lib/auth-guard";
import { getPassStatus, stripeCustomerOf } from "@/lib/account";

export async function POST() {
  const guard = await requireUser();
  if (guard instanceof Response) return guard;
  // Paywall switched off (pro_upgrade flag, lib/partners.ts): no checkout.
  if (!(await getServerPartners()).paywall) {
    return Response.json({ error: "Upgrades are not available right now" }, { status: 403 });
  }
  const { user } = guard;

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const priceId = process.env.STRIPE_PRO_PRICE_ID;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!stripeKey || !priceId) {
    return Response.json({ error: "Stripe not configured" }, { status: 500 });
  }

  const pass = await getPassStatus(user.id).catch(() => undefined);
  if (pass === undefined) return Response.json({ error: "Couldn't check your plan just now. Try again in a moment." }, { status: 503 });
  if (pass?.recurring) return Response.json({ error: "You already have meshi+" }, { status: 409 });
  const customer = await stripeCustomerOf(user.id);

  const stripe = new Stripe(stripeKey);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    payment_method_types: ["card"],
    ...(customer ? { customer } : { customer_email: user.email }),
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: { user_id: user.id },
    // Renewals and cancellations arrive about the subscription, not this session.
    subscription_data: { metadata: { user_id: user.id } },
    success_url: `${appUrl}/chat?upgraded=true`,
    cancel_url: `${appUrl}/chat`,
  });

  return Response.json({ url: session.url });
}
