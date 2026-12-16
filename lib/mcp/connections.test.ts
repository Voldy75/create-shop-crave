/** A new sign-in drops the old refresh token; a renewal without one keeps it. */
import { expect, test, vi } from "vitest";

const upsert = vi.hoisted(() => vi.fn<(row: Record<string, unknown>) => Promise<{ error: null }>>(async () => ({ error: null })));
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: async () => ({ from: () => ({ upsert }) }) }));
const { persistConnection } = await import("./connections");

test.each([
  ["cleared on a new sign-in", null, { refresh_token: null }],
  ["replaced", "new", { refresh_token: "new" }],
  ["kept on a renewal", undefined, {}],
])("%s", async (_n, refreshToken, saved) => {
  await persistConnection("u", "swiggy", { accessToken: "a", tokenType: "Bearer", scope: "", expiresInSec: 60, refreshToken });
  const row = upsert.mock.lastCall![0];
  expect("refresh_token" in row ? { refresh_token: row.refresh_token } : {}).toEqual(saved);
});
