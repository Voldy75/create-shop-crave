/** What an AI request may carry, and what happens when usage cannot be counted. */
import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ task: { id: "t", steps: 0, tool_calls: 0 } as Record<string, unknown>, rpcError: false, profileError: false }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u" } }, error: null }) } }),
  createServiceClient: async () => ({
    rpc: async () => (db.rpcError ? { data: null, error: { code: "X", message: "down" } } : { data: { allowed: true, count: 1 }, error: null }),
    from: (table: string) => {
      const where: Record<string, unknown> = {};
      let patch: Record<string, unknown> | null = null;
      const q = {
        select: () => q,
        update: (p: Record<string, unknown>) => ((patch = p), q),
        eq: (k: string, v: unknown) => ((where[k] = v), q),
        maybeSingle: async () => {
          if (table === "agent_tasks") return { data: where.id === "t" ? { ...db.task } : null, error: null };
          return { data: null, error: table === "user_profiles" && db.profileError ? { message: "down" } : null };
        },
        then: (ok: (v: unknown) => void) => {
          const hit = where.steps === db.task.steps && where.tool_calls === db.task.tool_calls;
          if (hit) Object.assign(db.task, patch);
          ok({ data: hit ? [{ id: "t" }] : [], error: null });
        },
      };
      return q;
    },
  }),
}));

import { denyIfRestricted, requireUser } from "./auth-guard";
import { newestWithin, toModelMessages } from "./ai-messages";
import { boModelMessages } from "./bo/messages";
import { reserveTaskSteps, settleTaskSteps } from "./bo/tasks";
import type { ResolvedLimits } from "./limits";
import { checkAndIncrementPhotoUsage } from "./photo-quota";
import { checkAndIncrementUsage } from "./rate-limit";
import { sameOriginUrl } from "./utils";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  Object.assign(db, { task: { id: "t", steps: 0, tool_calls: 0 }, rpcError: false, profileError: false });
});

const file = { type: "file", mediaType: "video/mp4", url: "https://example.com/v.mp4" };
const text = { type: "text", text: "hello" };

it.each([["chat", toModelMessages], ["bo", boModelMessages]])("%s forwards text, never files", async (_n, convert) => {
  const out = await convert([{ role: "user", parts: [file, text] }, { role: "user", parts: [file] }]);
  expect(out).toHaveLength(1);
  expect(JSON.stringify(out)).not.toContain("example.com");
});

it("keeps the newest turns of a long thread, and nothing when the last is too long", async () => {
  expect(newestWithin(["aaaa", "bb", "cc"], 8)).toEqual(["bb", "cc"]);
  expect(await toModelMessages([{ role: "user", parts: [{ type: "text", text: "x".repeat(200_001) }] }])).toEqual([]);
});

it("turns running at once never take more than the task's steps", async () => {
  const got = await Promise.all(Array.from({ length: 6 }, () => reserveTaskSteps("u", "t", 8, 24)));
  expect(got.reduce((a, b) => a + b)).toBe(24);
  expect(db.task.steps).toBe(24);
  await settleTaskSteps("u", "t", 5, 3);
  expect(db.task).toMatchObject({ steps: 19, tool_calls: 3 });
  expect(await reserveTaskSteps("u", "t", 8, 24)).toBe(5);
  expect(await reserveTaskSteps("u", "other", 8, 24)).toBe(0);
});

it("does not hand out uncounted AI calls when usage cannot be counted", async () => {
  const limits = { chat: 2, photo: 2 } as ResolvedLimits;
  expect((await checkAndIncrementUsage("u", limits)).allowed).toBe(true);
  db.rpcError = true;
  await expect(checkAndIncrementUsage("u", limits)).rejects.toThrow("Try again");
  await expect(checkAndIncrementPhotoUsage("u", limits)).rejects.toThrow("Try again");
});

it("keeps a user signed in when their profile cannot be read, but pauses paid AI", async () => {
  const ok = await requireUser();
  expect(ok instanceof Response ? ok : denyIfRestricted(ok.profile)).toBeNull();
  db.profileError = true;
  const guard = await requireUser();
  if (guard instanceof Response) throw new Error("signed out");
  expect(denyIfRestricted(guard.profile)?.status).toBe(503);
});

it("sign-in only lands on our own pages", () => {
  const to = (p: string | null) => sameOriginUrl(p, "https://app.example", "/chat").href;
  expect(to("/m/plan?x=1#a")).toBe("https://app.example/m/plan?x=1#a");
  for (const p of [null, "", "@other.example", "//other.example", "/\\other.example", "https://other.example", ".other.example"]) {
    expect(to(p)).toBe("https://app.example/chat");
  }
});
