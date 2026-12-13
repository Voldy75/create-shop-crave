import Stripe from "stripe";
import { GrantError, syncStripeSubscription } from "@/lib/subscription";

/**
 * Keeps pro_subscriptions in step with Stripe. Enable exactly these events on
 * the endpoint; renewals and failed payments arrive as subscription.updated.
 */
const EVENTS = ["checkout.session.completed", "customer.subscription.updated", "customer.subscription.deleted"];

export async function POST(req: Request) {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripeKey || !webhookSecret) {
    return Response.json({ error: "Stripe not configured" }, { status: 500 });
  }

  const stripe = new Stripe(stripeKey);
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig) {
    return Response.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }
  if (!EVENTS.includes(event.type)) return Response.json({ received: true });

  const object = event.data.object as Stripe.Checkout.Session | Stripe.Subscription;
  const ref = object.object === "checkout.session" ? object.subscription : object.id;
  const subscriptionId = typeof ref === "string" ? ref : ref?.id;
  if (!subscriptionId) return Response.json({ received: true });

  // Events can arrive late or out of order, so act on the subscription as it
  // is now. A throw here is a 500, which makes Stripe send the event again.
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const userId = sub.metadata.user_id || object.metadata?.user_id;
  if (!userId) {
    console.error("Stripe webhook: missing user_id in metadata", event.id);
    return Response.json({ received: true });
  }

  try {
    await syncStripeSubscription(userId, sub);
  } catch (e) {
    if (!(e instanceof GrantError && e.userGone)) throw e;
    // The account was deleted while its checkout was still open: stop billing it.
    await stripe.subscriptions.cancel(sub.id);
    console.error("Stripe webhook: cancelled a subscription for a deleted account; refund it by hand:", sub.id);
  }
  return Response.json({ received: true });
}
