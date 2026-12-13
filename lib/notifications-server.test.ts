/** Notification routes and the nightly job, against a fake database, Twilio and push services. */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const h = vi.hoisted(() => {
  process.env.TWILIO_AUTH_TOKEN = "token";
  process.env.TWILIO_ACCOUNT_SID = "AC1";
  process.env.TWILIO_WHATSAPP_FROM = "whatsapp:+14155238886";
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = process.env.VAPID_PRIVATE_KEY = "key";
  process.env.CRON_SECRET = "cron";
  return {
    me: "a",
    tables: {} as Record<string, Row[]>,
    broken: new Set<string>(),
    texts: [] as string[],
    pushes: [] as string[],
    push: (async () => {}) as (endpoint: string) => Promise<void>,
    composed: 0,
  };
});

const read = (r: Row, col: string) => {
  const v = col.split("->>").reduce<unknown>((x, k) => (x as Row | null)?.[k], r);
  return col.includes("->>") && v !== undefined ? String(v) : v;
};
vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: async () => ({
    from: (table: string) => {
      let hit = (h.tables[table] ??= []);
      let patch: Row | null = null;
      const error = h.broken.has(table) ? { message: "down" } : null;
      const keep = (f: (r: Row) => boolean) => ((hit = hit.filter(f)), q);
      const q = {
        select: () => q,
        update: (p: Row) => ((patch = p), q),
        insert: async (r: Row) => (h.tables[table].push({ send_date: "today", ...r }), { error }),
        upsert: async (r: Row) => {
          const mine = h.tables[table].find((x) => x.user_id === r.user_id);
          if (mine) Object.assign(mine, r);
          else h.tables[table].push({ whatsapp_status: "none", ...r });
          return { error };
        },
        eq: (c: string, v: unknown) => (c === "send_date" ? q : keep((r) => read(r, c) === v)),
        neq: (c: string, v: unknown) => keep((r) => read(r, c) !== v),
        in: (c: string, v: unknown[]) => keep((r) => v.includes(read(r, c))),
        gte: () => q,
        or: () => q,
        order: () => q,
        limit: () => q,
        maybeSingle: async () => ({ data: error ? null : (hit[0] ?? null), error }),
        then: (ok: (v: unknown) => void) => {
          if (patch && !error) hit.forEach((r) => Object.assign(r, patch));
          ok({ data: error ? null : hit.map((r) => ({ ...r })), count: hit.length, error });
        },
      };
      return q;
    },
  }),
}));
vi.mock("@/lib/auth-guard", () => ({ requireUser: async () => ({ user: { id: h.me }, profile: {} }) }));
vi.mock("@/lib/feature-flags-server", () => ({ getServerFlag: async () => true }));
vi.mock("twilio", () => ({
  default: Object.assign(() => ({ messages: { create: async ({ to }: { to: string }) => (h.texts.push(to), { sid: "SM1" }) } }), {
    validateRequest: (_t: string, sig: string) => sig === "good",
  }),
}));
vi.mock("web-push", () => ({
  default: {
    setVapidDetails: () => {},
    sendNotification: async (s: { endpoint: string }, _b: string, o: { timeout: number }) => {
      expect(o.timeout).toBeGreaterThan(0);
      h.pushes.push(s.endpoint);
      await h.push(s.endpoint);
    },
  },
}));
vi.mock("@/lib/coach-insights", () => ({ composeNudge: async () => (h.composed++, { title: "T", body: "B" }) }));

import { GET as cron } from "@/app/api/cron/daily-nudge/route";
import { POST as subscribe } from "@/app/api/notifications/push/subscribe/route";
import { POST as enrollRoute } from "@/app/api/notifications/whatsapp/enroll/route";
import { POST as testRoute } from "@/app/api/notifications/whatsapp/test/route";
import { POST as webhook } from "@/app/api/notifications/whatsapp/webhook/route";
import { isPushService } from "./web-push";

const PHONE = "+919876543210";
const post = (body: unknown) => new Request("http://x/", { method: "POST", body: JSON.stringify(body) });
const enroll = async (me: string, body: Row = { phone: PHONE }) => {
  h.me = me;
  return (await (await enrollRoute(post(body))).json()) as { phone?: string; joinInstructions?: { code: string } };
};
const text = (Body: string, sig = "good", From = `whatsapp:${PHONE}`) =>
  webhook(new Request("http://x/", { method: "POST", headers: { "x-twilio-signature": sig }, body: new URLSearchParams({ From, Body }) }));
const subs = () => h.tables.notification_subscriptions;
const status = (id: string) => subs().find((r) => r.user_id === id)?.whatsapp_status;

beforeEach(() => {
  for (const m of ["error", "warn"] as const) vi.spyOn(console, m).mockImplementation(() => {});
  Object.assign(h, { me: "a", texts: [], pushes: [], composed: 0, push: async () => {} });
  h.broken.clear();
  h.tables = { notification_subscriptions: [], notification_log: [], user_profiles: [], nutrition_goals: [], meal_logs: [] };
});

describe("whatsapp", () => {
  it("is on only after the user's own code arrives from that number", async () => {
    const a = (await enroll("a")).joinInstructions!.code;
    const b = (await enroll("b")).joinInstructions!.code;
    expect(a).not.toBe(b);
    await text("hello");
    await text(a, "bad");
    await text(a, "good", "whatsapp:+910000000000");
    expect([status("a"), status("b")]).toEqual(["pending", "pending"]);
    await text(` ${a.toLowerCase()} `);
    expect([status("a"), status("b")]).toEqual(["active", "none"]);
  });

  it("moves a number to whoever confirms it last", async () => {
    await text((await enroll("a")).joinInstructions!.code);
    await text((await enroll("b")).joinInstructions!.code);
    expect([status("a"), status("b")]).toEqual(["none", "active"]);
  });

  it("STOP reaches every account with the number, and START only confirmed ones", async () => {
    await text((await enroll("a")).joinInstructions!.code);
    await enroll("b");
    await text("STOP");
    expect(subs().map((r) => r.whatsapp_enabled)).toEqual([false, false]);
    await text("start");
    expect([status("a"), status("b")]).toEqual(["active", "none"]);
  });

  it("turning it back on keeps a confirmed number, and asks for one that is missing", async () => {
    expect(await enroll("a", {})).toMatchObject({ ok: true, phone: null });
    await text((await enroll("a")).joinInstructions!.code);
    expect((await enroll("a", {})).joinInstructions).toBeUndefined();
    expect(status("a")).toBe("active");
    expect((await enroll("a", { phone: "+911111111111" })).joinInstructions).toBeDefined();
    expect(status("a")).toBe("pending");
  });

  it("sends at most five tests a day, and none when they cannot be counted", async () => {
    await text((await enroll("a")).joinInstructions!.code);
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await testRoute()).status);
    expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
    h.tables.notification_log = [];
    h.broken.add("notification_log");
    expect((await testRoute()).status).toBe(500);
    expect(h.texts).toHaveLength(5);
  });
});

describe("push", () => {
  it("knows the browsers' push services", () => {
    for (const e of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-bl2p.notify.windows.com/w/?token=x", "https://web.push.apple.com/x"])
      expect(isPushService(e), e).toBe(true);
    for (const e of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://fcm.googleapis.com.example.com/x", "https://example.com/", "https://10.0.0.5/", "https://u@fcm.googleapis.com/", "", null])
      expect(isPushService(e), String(e)).toBe(false);
  });

  it("does not save any other address", async () => {
    const sub = (endpoint: string) => post({ subscription: { endpoint, keys: { p256dh: "k", auth: "a" } } });
    expect((await subscribe(sub("https://example.com/x"))).status).toBe(400);
    expect(subs()).toHaveLength(0);
    expect((await subscribe(sub("https://fcm.googleapis.com/x"))).status).toBe(200);
  });
});

describe("nightly job", () => {
  const add = (id: string, over: Row = {}) => {
    subs().push({ user_id: id, web_push_enabled: true, web_push_subscription: { endpoint: `https://fcm.googleapis.com/${id}` }, ...over });
    h.tables.nutrition_goals.push({ user_id: id, daily_calories: 2000 });
  };
  const run = async (headers: Record<string, string> = { authorization: "Bearer cron" }, url = "http://x/") => {
    const res = await cron(new Request(url, { headers }));
    return { status: res.status, summary: (await res.json()).summary };
  };

  it("takes its secret from the header only", async () => {
    expect((await run({}, "http://x/?token=cron")).status).toBe(401);
    expect((await run()).status).toBe(200);
  });

  it("skips accounts that are not active before calling the model", async () => {
    for (const s of ["banned", "restricted", "active"]) {
      add(s);
      h.tables.user_profiles.push({ user_id: s, status: s });
    }
    add("no-profile");
    expect((await run()).summary.sent.web_push).toBe(2);
    expect(h.composed).toBe(2);
    h.broken.add("user_profiles");
    expect((await run()).summary.errors).toBe(4);
    expect(h.composed).toBe(2);
  });

  it("sends once a day, whatever tests were sent", async () => {
    add("a", { whatsapp_enabled: true, whatsapp_status: "active", phone_e164: PHONE, last_inbound_at: new Date().toISOString() });
    h.tables.notification_log.push({ user_id: "a", channel: "whatsapp", payload: { test: true } });
    expect((await run()).summary.sent).toMatchObject({ web_push: 1, whatsapp: 1 });
    expect((await run()).summary.sent).toMatchObject({ web_push: 0, whatsapp: 0 });
    expect(h.composed).toBe(1);
  });

  it("one slow or failing user does not hold up the rest", async () => {
    for (let i = 0; i < 12; i++) add(`u${i}`);
    let release = () => {};
    h.push = (e) => {
      if (e.endsWith("/u0")) return new Promise((r) => (release = r));
      return e.endsWith("/u1") ? Promise.reject(new Error("boom")) : Promise.resolve();
    };
    const done = run();
    await vi.waitFor(() => expect(h.pushes).toHaveLength(12));
    release();
    expect((await done).summary).toMatchObject({ processed: 12, errors: 1, sent: { web_push: 11 } });
  });
});

it("without a Twilio token, accepts unsigned messages in local dev only", async () => {
  vi.resetModules();
  vi.stubEnv("TWILIO_AUTH_TOKEN", "");
  const { validateTwilioSignature, whatsappCode } = await import("./twilio");
  expect(validateTwilioSignature(null, "http://x/", {})).toBe(false);
  expect(whatsappCode("a", PHONE)).toBeNull();
  vi.stubEnv("NODE_ENV", "development");
  expect(validateTwilioSignature(null, "http://x/", {})).toBe(true);
  vi.unstubAllEnvs();
});
