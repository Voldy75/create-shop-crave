/** Payments and account deletion: the real routes against a fake database, Stripe and Razorpay. */
import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({
  user: "user-a",
  rows: new Map<string, Row>(),
  readFails: false,
  gone: new Set<string>(),
  deleted: [] as string[],
  rzpOrder: {} as Row,
  rzpPayment: {} as Row,
  subs: new Map<string, Row>(),
  cancelled: [] as string[],
  event: {} as Row,
  checkout: null as Row | null,
}));

vi.mock("@/lib/auth-guard", () => ({ requireUser: async () => ({ user: { id: h.user, email: "a@example.com" }, profile: {} }) }));
vi.mock("@/lib/feature-flags-server", () => ({ getServerPartners: async () => ({ paywall: true }), getServerFlag: async () => true }));
vi.mock("@/lib/mcp/registry", () => ({ getProvider: async () => null }));
vi.mock("@/lib/mcp/oauth", () => ({ revokeToken: async () => {} }));
vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: async () => ({
    auth: { admin: { deleteUser: async (id: string) => (h.deleted.push(id), { error: null }) } },
    from: (table: string) => {
      const where: Row = {};
      let patch: Row | null = null;
      const hits = () => (table === "pro_subscriptions" ? [...h.rows.values()].filter((r) => Object.entries(where).every(([k, v]) => r[k] === v)) : []);
      const q = {
        select: () => q,
        update: (p: Row) => ((patch = p), q),
        eq: (k: string, v: unknown) => ((where[k] = v), q),
        maybeSingle: async () => (h.readFails ? { data: null, error: { message: "down" } } : { data: hits()[0] ?? null, error: null }),
        upsert: async (r: Row) => {
          const id = r.user_id as string;
          if (h.gone.has(id)) return { error: { code: "23503", message: "fk" } };
          h.rows.set(id, { ...h.rows.get(id), ...r });
          return { error: null };
        },
        then: (ok: (v: unknown) => void) => {
          if (patch) for (const r of hits()) Object.assign(r, patch);
          ok({ data: hits(), error: null });
        },
      };
      return q;
    },
  }),
}));
vi.mock("razorpay", () => ({
  default: class {
    orders = { fetch: async () => h.rzpOrder, create: async () => ({ id: "order_1" }) };
    payments = { fetch: async () => h.rzpPayment, capture: async () => (h.rzpPayment = { ...h.rzpPayment, status: "captured" }) };
  },
}));
vi.mock("stripe", () => ({
  default: class {
    webhooks = { constructEvent: () => h.event };
    checkout = { sessions: { create: async (a: Row) => ((h.checkout = a), { url: "https://pay" }) } };
    subscriptions = {
      retrieve: async (id: string) => h.subs.get(id),
      list: ({ customer }: { customer: string }) => [...h.subs.values()].filter((s) => s.customer === customer),
      cancel: async (id: string) => {
        h.cancelled.push(id);
        h.subs.get(id)!.status = "canceled";
      },
    };
  },
}));

const { POST: verify } = await import("@/app/api/subscribe/razorpay/verify/route");
const { POST: webhook } = await import("@/app/api/subscribe/stripe/webhook/route");
const { POST: stripeCheckout } = await import("@/app/api/subscribe/stripe/route");
const { POST: razorpayCheckout } = await import("@/app/api/subscribe/razorpay/route");
const { POST: deleteRoute } = await import("@/app/api/account/delete/route");

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);
const post = (body: unknown) => new Request("http://x", { method: "POST", headers: { "content-type": "application/json", "stripe-signature": "s" }, body: JSON.stringify(body) });
const sign = (o: string, p: string) => crypto.createHmac("sha256", "secret").update(`${o}|${p}`).digest("hex");
const pay = (p = "pay_1") => verify(post({ razorpay_order_id: "order_1", razorpay_payment_id: p, razorpay_signature: sign("order_1", p) }));
const sub = (over: Row = {}) => ({ id: "sub_1", object: "subscription", customer: "cus_1", status: "active", metadata: { user_id: "user-a" }, items: { data: [{ current_period_end: now() + 30 * DAY }] }, ...over });
const send = (type: string, object: Row) => ((h.event = { id: "evt", type, data: { object } }), webhook(post({})));
const remove = () => deleteRoute(post({ confirm: "DELETE", acknowledgePass: true }));
const row = () => h.rows.get("user-a");

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRO_PRICE_ID"]) vi.stubEnv(k, "secret");
  Object.assign(h, { user: "user-a", readFails: false, deleted: [], cancelled: [], checkout: null });
  h.rows.clear();
  h.subs.clear();
  h.gone.clear();
  h.rzpOrder = { id: "order_1", amount: 74900, currency: "INR", notes: { user_id: "user-a" } };
  h.rzpPayment = { order_id: "order_1", amount: 74900, currency: "INR", status: "captured", amount_refunded: 0, created_at: now() };
});

describe("razorpay pass", () => {
  it("gives 31 days from the payment, however often it is checked", async () => {
    h.rzpPayment.created_at = now() - 10 * DAY;
    expect((await pay()).status).toBe(200);
    const end = row()!.current_period_end;
    expect(Math.round((Date.parse(end as string) / 1000 - now()) / DAY)).toBe(21);
    expect((await pay()).status).toBe(200);
    expect(row()!.current_period_end).toBe(end);
  });

  it("captures a payment that is only authorised so far", async () => {
    h.rzpPayment.status = "authorized";
    expect((await pay()).status).toBe(200);
  });

  it.each([
    ["someone else's order", () => (h.user = "user-b")],
    ["a refunded payment", () => (h.rzpPayment.amount_refunded = 100)],
    ["a failed payment", () => (h.rzpPayment.status = "failed")],
    ["another amount", () => (h.rzpOrder.amount = h.rzpPayment.amount = 100)],
    ["another order's payment", () => (h.rzpPayment.order_id = "order_2")],
    ["a payment older than the pass", () => (h.rzpPayment.created_at = now() - 32 * DAY)],
  ])("refuses %s", async (_name, change) => {
    change();
    expect((await pay()).status).toBe(400);
    expect(h.rows.size).toBe(0);
  });

  it("refuses a wrong signature", async () => {
    const bad = (s: string) => verify(post({ razorpay_order_id: "order_1", razorpay_payment_id: "pay_1", razorpay_signature: s }));
    expect((await bad("short")).status).toBe(400);
    expect((await bad(sign("order_1", "pay_2"))).status).toBe(400);
  });

  it("does not shorten a longer pass", async () => {
    h.subs.set("sub_1", sub({ items: { data: [{ current_period_end: now() + 300 * DAY }] } }));
    await send("checkout.session.completed", { object: "checkout.session", subscription: "sub_1" });
    expect((await pay()).status).toBe(200);
    expect(row()!.provider).toBe("stripe");
  });
});

describe("stripe subscription", () => {
  it("follows purchase, renewal, failed payment and cancellation", async () => {
    h.subs.set("sub_1", sub());
    await send("checkout.session.completed", { object: "checkout.session", subscription: "sub_1" });
    expect(row()).toMatchObject({ status: "active", provider_customer_id: "cus_1" });

    const renewed = now() + 60 * DAY;
    h.subs.set("sub_1", sub({ items: { data: [{ current_period_end: renewed }] } }));
    await send("customer.subscription.updated", { object: "subscription", id: "sub_1" });
    expect(row()!.current_period_end).toBe(new Date(renewed * 1000).toISOString());

    h.subs.set("sub_1", sub({ status: "past_due" }));
    await send("customer.subscription.updated", { object: "subscription", id: "sub_1" });
    expect(row()!.status).toBe("past_due");

    h.subs.set("sub_1", sub({ status: "canceled" }));
    await send("customer.subscription.deleted", { object: "subscription", id: "sub_1" });
    expect(row()!.status).toBe("cancelled");
  });

  it("an old subscription ending leaves a newer pass alone", async () => {
    await pay();
    h.subs.set("sub_1", sub({ status: "canceled" }));
    await send("customer.subscription.deleted", { object: "subscription", id: "sub_1" });
    expect(row()).toMatchObject({ provider: "razorpay", status: "active" });
  });

  it("stops billing an account deleted during checkout", async () => {
    h.gone.add("user-a");
    h.subs.set("sub_1", sub());
    expect((await send("checkout.session.completed", { object: "checkout.session", subscription: "sub_1" })).status).toBe(200);
    expect(h.cancelled).toEqual(["sub_1"]);
  });

  it("does not start a second purchase on top of a live subscription", async () => {
    h.subs.set("sub_1", sub());
    await send("checkout.session.completed", { object: "checkout.session", subscription: "sub_1" });
    expect((await stripeCheckout()).status).toBe(409);
    expect((await razorpayCheckout()).status).toBe(409);
  });

  it("names the user on the subscription itself", async () => {
    expect((await stripeCheckout()).status).toBe(200);
    expect(h.checkout).toMatchObject({ subscription_data: { metadata: { user_id: "user-a" } }, customer_email: "a@example.com" });
  });
});

describe("account deletion", () => {
  it("deletes nothing when the subscription cannot be read", async () => {
    h.readFails = true;
    expect((await remove()).status).toBe(503);
    expect(h.deleted).toEqual([]);
  });

  it("cancels Stripe even after a later Razorpay purchase", async () => {
    h.subs.set("sub_1", sub({ items: { data: [{ current_period_end: now() + DAY }] } }));
    await send("checkout.session.completed", { object: "checkout.session", subscription: "sub_1" });
    await pay();
    expect(row()!.provider).toBe("razorpay");
    expect((await remove()).status).toBe(200);
    expect(h.cancelled).toEqual(["sub_1"]);
    expect(h.deleted).toEqual(["user-a"]);
  });

  it("cancels an unpaid subscription too, and skips ended ones", async () => {
    h.subs.set("sub_1", sub());
    await send("checkout.session.completed", { object: "checkout.session", subscription: "sub_1" });
    h.subs.set("sub_1", sub({ status: "past_due" }));
    h.subs.set("sub_0", sub({ id: "sub_0", status: "canceled" }));
    await send("customer.subscription.updated", { object: "subscription", id: "sub_1" });
    expect((await remove()).status).toBe(200);
    expect(h.cancelled).toEqual(["sub_1"]);
  });

  it("stops when Stripe cannot be reached", async () => {
    h.rows.set("user-a", { user_id: "user-a", provider: "stripe", status: "active", provider_customer_id: "cus_1", provider_subscription_id: "sub_1" });
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect((await remove()).status).toBe(502);
    expect(h.deleted).toEqual([]);
  });

  it("deletes a free account without touching Stripe", async () => {
    expect((await remove()).status).toBe(200);
    expect(h.cancelled).toEqual([]);
    expect(h.deleted).toEqual(["user-a"]);
  });
});
