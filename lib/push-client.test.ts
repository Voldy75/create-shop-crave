import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
let rows: Row[] = [];
let failUpdates = false;
let me = "user-a";

const read = (r: Row, col: string) =>
  col.split("->>").reduce<unknown>((v, k) => (v as Row | null)?.[k], r);

// The three calls used on notification_subscriptions, over `rows`.
function client() {
  return {
    from: () => ({
      update: (patch: Row) => {
        let hit = rows;
        const q = {
          eq: (c: string, v: unknown) => ((hit = hit.filter((r) => read(r, c) === v)), q),
          neq: (c: string, v: unknown) => ((hit = hit.filter((r) => read(r, c) !== v)), q),
          then: (done: (r: unknown) => void) => {
            if (failUpdates) return done({ error: { message: "down" } });
            hit.forEach((r) => Object.assign(r, patch));
            done({ error: null });
          },
        };
        return q;
      },
      upsert: async (row: Row) => {
        const mine = rows.find((r) => r.user_id === row.user_id);
        if (mine) Object.assign(mine, row);
        else rows.push({ ...row });
        return { error: null };
      },
    }),
  };
}
vi.mock("@/lib/supabase/client", () => ({ createClient: client }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client(), createServiceClient: async () => client() }));
vi.mock("@/lib/auth-guard", () => ({ requireUser: async () => ({ user: { id: me } }) }));

const unregister = vi.fn(async () => {});
vi.mock("@capacitor/push-notifications", () => ({
  PushNotifications: {
    checkPermissions: async () => ({ receive: "granted" }),
    addListener: async (event: string, cb: (t: { value: string }) => void) => {
      if (event === "registration") setTimeout(() => cb({ value: "phone-1" }));
      return { remove: () => {} };
    },
    register: async () => {},
    unregister: () => unregister(),
  },
}));

import { POST as registerPhone } from "@/app/api/notifications/native/register/route";
import { POST as subscribeBrowser } from "@/app/api/notifications/push/subscribe/route";
import { registerNativePush } from "./native-bridge";
import { releaseDevicePush } from "./push-client";

const sub = (endpoint: string) => ({ endpoint, keys: { p256dh: "k", auth: "a" } });
const post = (body: unknown) => new Request("http://localhost/", { method: "POST", body: JSON.stringify(body) });
const unsubscribe = vi.fn(async () => true);

function browser(endpoint: string | null) {
  const pushManager = { getSubscription: async () => (endpoint ? { endpoint, unsubscribe } : null) };
  vi.stubGlobal("window", { PushManager: class {}, Notification: class {} });
  vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => ({ pushManager }) } });
}

beforeEach(() => {
  rows = [];
  failUpdates = false;
  me = "user-a";
  unsubscribe.mockClear();
  unregister.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("signing out", () => {
  it("stops this browser", async () => {
    browser("https://fcm.googleapis.com/1");
    rows = [{ user_id: "user-a", web_push_enabled: true, web_push_subscription: sub("https://fcm.googleapis.com/1") }];
    await releaseDevicePush("user-a");
    expect(rows[0]).toMatchObject({ web_push_enabled: false, web_push_subscription: null });
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it("leaves the account's other browser on", async () => {
    browser("https://fcm.googleapis.com/1");
    rows = [{ user_id: "user-a", web_push_enabled: true, web_push_subscription: sub("https://fcm.googleapis.com/2") }];
    await releaseDevicePush("user-a");
    expect(rows[0].web_push_enabled).toBe(true);
  });

  it("still unsubscribes the browser when the server can't be updated", async () => {
    browser("https://fcm.googleapis.com/1");
    failUpdates = true;
    await releaseDevicePush("user-a");
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it("does not hang on a browser that never answers", async () => {
    browser("https://fcm.googleapis.com/1");
    unsubscribe.mockReturnValueOnce(new Promise(() => {}));
    await releaseDevicePush("user-a", 20);
  });

  it("stops this phone", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" } });
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => registerPhone(new Request("http://localhost/", init)));
    await registerNativePush();
    expect(rows[0]).toMatchObject({ native_push_enabled: true, native_push_token: "phone-1" });
    await releaseDevicePush("user-a");
    expect(rows[0]).toMatchObject({ native_push_enabled: false, native_push_token: null });
    expect(unregister).toHaveBeenCalledOnce();
  });
});

describe("a device belongs to the last account that registered it", () => {
  it("phone", async () => {
    await registerPhone(post({ token: "t", platform: "ios" }));
    me = "user-b";
    expect((await registerPhone(post({ token: "t", platform: "ios" }))).status).toBe(200);
    expect(rows.map((r) => r.native_push_token)).toEqual([null, "t"]);
  });

  it("browser", async () => {
    await subscribeBrowser(post({ subscription: sub("https://fcm.googleapis.com/1") }));
    me = "user-b";
    expect((await subscribeBrowser(post({ subscription: sub("https://fcm.googleapis.com/1") }))).status).toBe(200);
    expect(rows.map((r) => r.web_push_enabled)).toEqual([false, true]);
  });

  it("is not registered twice when the old account can't be cleared", async () => {
    rows = [{ user_id: "user-a", native_push_enabled: true, native_push_token: "t" }];
    me = "user-b";
    failUpdates = true;
    expect((await registerPhone(post({ token: "t", platform: "ios" }))).status).toBe(500);
    expect(rows).toHaveLength(1);
  });
});
