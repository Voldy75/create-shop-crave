/** A payment watch that loses the Swiggy login says so once, and finishes after a reconnect. */
import { beforeEach, expect, test, vi } from "vitest";
import type { OpenServer } from "@/lib/mcp/client";

const mcp = vi.hoisted(() => ({ connection: "ok", connectError: null as Error | null, callTool: async (): Promise<unknown> => ({}) }));
vi.mock("@/lib/mcp/registry", () => ({ activeProviders: async () => [{ id: "swiggy" }] }));
vi.mock("@/lib/mcp/connections", () => ({ ensureFreshConnection: async () => ({ status: mcp.connection, connection: { accessToken: "t" } }) }));
vi.mock("@/lib/mcp/client", () => ({
  closeAll: async () => {},
  connectProvider: async (_p: string, _t: string, onError: (e: unknown) => void) => {
    if (mcp.connectError) onError(mcp.connectError);
    return mcp.connectError ? [] : [{ serviceKey: "im", client: { callTool: mcp.callTool } } as unknown as OpenServer];
  },
}));
vi.mock("@/lib/bo/tasks", () => ({ logId: () => "log", getTask: null, updatePlanIfUnchanged: null, addTaskEvent: null }));
vi.mock("@/lib/bo/notify", () => ({ notifyUser: null }));

const { paymentLine, paymentLink, watchPayment } = await import("./follow");
const { boTaskStatus } = await import("./task-status");

const refused = Object.assign(new Error("nope"), { code: 401 });
let now: number;
let version: number;
let plan: { payment: Record<string, unknown> };
let notes: string[];

const run = () =>
  watchPayment("u", "t", now + 280_000, () => "", {
    getTask: (async () => ({ plan, updated_at: String(version) })) as never,
    updatePlanIfUnchanged: async (_u, _t, seen, next) => {
      if (seen !== String(version)) return false;
      version++;
      plan = next as typeof plan;
      return true;
    },
    addTaskEvent: async () => true,
    notifyUser: async (_u, _t, m) => void notes.push(m.title),
    sleep: async (ms) => void (now += ms),
    now: () => now,
  });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  now = Date.parse("2026-12-13T10:00:00Z");
  version = 0;
  notes = [];
  plan = { payment: { service: "im", orderId: "o1", paasId: "p1", startedAt: new Date(now).toISOString() } };
  mcp.connection = "ok";
  mcp.connectError = null;
  mcp.callTool = async () => ({ content: [], structuredContent: { status: "SUCCESS", result: "success" } });
});

test.each([
  ["the saved login has expired", () => (mcp.connection = "expired")],
  ["Swiggy refuses the connection", () => (mcp.connectError = refused)],
  ["Swiggy refuses the check", () => (mcp.callTool = async () => Promise.reject(refused))],
])("%s: told once, then finished after a reconnect", async (_n, lose) => {
  const working = mcp.callTool;
  lose();
  await run();
  now += 31_000; // the lease runs out, the chat polls again
  await run();
  expect(notes).toEqual(["Reconnect Swiggy"]);
  expect(plan.payment.needsReconnect).toBe(true);
  expect(plan.payment.result).toBeUndefined();
  expect(paymentLine(plan)).toContain("NOT known whether they paid");

  Object.assign(mcp, { connection: "ok", connectError: null, callTool: working });
  now += 31_000;
  await run();
  expect(plan.payment).toMatchObject({ result: "success", needsReconnect: undefined });
  expect(notes).toEqual(["Reconnect Swiggy", "Your Swiggy order is placed"]);
});

test("the warning clears once a check works, even while the payment is pending", async () => {
  plan.payment.needsReconnect = true;
  let calls = 0;
  mcp.callTool = async () => {
    if (++calls === 2) expect(plan.payment.needsReconnect).toBeUndefined();
    return { content: [], structuredContent: { status: calls < 3 ? "PENDING" : "FAILED" } };
  };
  await run();
  expect(plan.payment.result).toBe("failed");
});

test("another kind of failure does not ask for a reconnect", async () => {
  mcp.callTool = async () => Promise.reject(new Error("Request timed out"));
  await run();
  expect(notes).toEqual([]);
  expect(plan.payment.needsReconnect).toBeUndefined();
});

test("the status strip asks for a reconnect, and never says a resent approval placed nothing", () => {
  const msgs = (output: unknown) => [{ role: "assistant", parts: [{ type: "tool-swiggy_im__checkout", state: "output-available", output }] }];
  const payment = { result: "pending" as const, amount: null, startedAt: "x" };
  const pending = msgs({ result: "PENDING_PAYMENT" });
  expect(boTaskStatus(pending, { status: "", payment })?.tone).toBe("you");
  expect(boTaskStatus(pending, { status: "", payment: { ...payment, reconnect: true } })?.label).toBe("Bo can’t check your payment");
  expect(boTaskStatus(msgs({ aborted: true, reason: "already_used" }))?.label).toBe("Already sent once");
});

test("the address is dropped once the payment has ended", async () => {
  plan.payment = { ...plan.payment, lat: 1, lng: 2, addressId: "a1" };
  await run();
  expect(plan.payment.result).toBe("success");
  expect(JSON.parse(JSON.stringify(plan.payment))).not.toHaveProperty("lat");
  expect(plan.payment.lng ?? plan.payment.addressId).toBeUndefined();
});

test.each([
  ["https://mcp.swiggy.com/deeplink-redirect?link=a%3Ab&mode=qr", true],
  ["https://swiggy.com.evil.example/pay", false],
  ["https://notswiggy.com/pay", false],
  ["https://mcp.swiggy.com@evil.example/pay", false],
  ["http://mcp.swiggy.com/pay", false],
])("pay link %s allowed: %s", (bridgeUrl, ok) => {
  expect(paymentLink({ structuredContent: { data: { bridgeUrl } } })).toBe(ok ? bridgeUrl : null);
  expect(paymentLink({ content: [{ type: "text", text: `bridgeUrl: ${bridgeUrl}` }] })).toBeNull();
});
