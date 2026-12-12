import { beforeEach, describe, expect, it, vi } from "vitest";

// What the server holds: meal_logs rows, and whether writes fail.
const server = { logs: [] as { id: string; user_id: string }[], down: false };

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-a" } } }) },
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          order: async () => ({ data: server.logs, error: null }),
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
      upsert: async (rows: { id: string; user_id: string }[]) => {
        if (server.down) return { error: { message: "offline" } };
        if (table === "meal_logs") server.logs.push(...rows);
        return { error: null };
      },
    }),
  }),
}));

import { claimDevice, clearLocalAccountData, signOutWarning } from "./account-client";
import { restoreDeviceProfile } from "./bo/consent-client";
import { pushUnsynced } from "./meal-sync";
import { getMealLogs, saveMealLog } from "./storage";

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

const meal = { date: "2026-12-12", mealType: "lunch", source: "search", name: "Dal", calories: 300, protein: 12, carbs: 40, fat: 8 } as const;

beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", memoryStorage());
  vi.stubGlobal("sessionStorage", memoryStorage());
  vi.spyOn(console, "error").mockImplementation(() => {});
  server.logs = [];
  server.down = false;
});

describe("device data belongs to one account", () => {
  it("keeps data made before sign-in, and the same user's data later", () => {
    saveMealLog(meal);
    expect(claimDevice("user-a")).toBe(false);
    expect(claimDevice("user-a")).toBe(false);
    expect(getMealLogs()).toHaveLength(1);
  });

  it("clears another account's data before it can be uploaded", () => {
    claimDevice("user-a");
    saveMealLog(meal);
    expect(claimDevice("user-b")).toBe(true);
    expect(getMealLogs()).toHaveLength(0);
    expect(claimDevice("user-b")).toBe(false); // no reload loop
  });

  it("wipes every kind of key but the theme", () => {
    for (const k of ["crave_byok_key", "meshi_conversations", "meshi.boAgent", "crave_theme", "sb-session"]) localStorage.setItem(k, "x");
    sessionStorage.setItem("meshi_active_recipe", "x");
    clearLocalAccountData();
    expect([localStorage.key(0), localStorage.key(1), localStorage.length]).toEqual(["crave_theme", "sb-session", 2]);
    expect(sessionStorage.length).toBe(0);
  });
});

describe("before sign-out", () => {
  it("uploads only the meals the account does not have", async () => {
    const first = saveMealLog(meal);
    server.logs = [{ id: first.id, user_id: "user-a" }];
    const second = saveMealLog(meal);
    expect(await pushUnsynced("user-a")).toBe(true);
    expect(server.logs.map((l) => l.id)).toEqual([first.id, second.id]);
  });

  it("says so when meals could not be uploaded", async () => {
    saveMealLog(meal);
    server.down = true;
    const saved = await pushUnsynced("user-a");
    expect(saved).toBe(false);
    expect(signOutWarning(saved)).toContain("will be lost");
  });

  it("asks only when something would be removed", () => {
    expect(signOutWarning(true)).toBeNull();
    localStorage.setItem("crave_dietaryPreferences", '["avoid peanuts"]');
    expect(signOutWarning(true)).toContain("allergy settings");
  });
});

describe("signing back in", () => {
  const reply = { profile: { diets: ["vegan"], allergies: ["peanuts"], tastes: ["thai"], goal: "lose" } };

  it("restores saved allergies to an empty device", async () => {
    vi.stubGlobal("fetch", async () => Response.json(reply));
    expect(await restoreDeviceProfile()).toBe(true);
    expect(JSON.parse(localStorage.getItem("crave_dietaryPreferences")!)).toEqual(["vegan", "avoid peanuts"]);
  });

  it("leaves preferences already on the device alone", async () => {
    vi.stubGlobal("fetch", async () => Response.json(reply));
    localStorage.setItem("crave_favoriteCuisines", '["Korean"]');
    expect(await restoreDeviceProfile()).toBe(false);
    expect(localStorage.getItem("crave_dietaryPreferences")).toBeNull();
  });
});
