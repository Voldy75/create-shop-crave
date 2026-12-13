/**
 * An approval must place exactly what its card showed. Runs the real AI SDK
 * (signed approvals) against a fake Swiggy and an in-memory event store.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { simulateReadableStream, streamText, type ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { OpenServer } from "@/lib/mcp/client";

const db = vi.hoisted(() => ({ events: [] as { task: string; kind: string; data?: Record<string, unknown> }[], failWrites: false }));
vi.mock("@/lib/mcp/client", () => ({ toolAllowed: () => true }));
vi.mock("@/lib/bo/tasks", () => ({
  logId: () => "log",
  getTask: async () => null,
  updateTask: async () => {},
  addTaskEvent: async (_u: string, task: string, kind: string, o: { data?: Record<string, unknown> } = {}) => {
    if (db.failWrites) return false;
    db.events.push({ task, kind, data: o.data });
    return true;
  },
  findApprovalRequest: async (_u: string, task: string, id: string) => {
    const e = db.events.find((x) => x.task === task && x.kind === "approval_requested" && x.data?.toolCallId === id);
    return e ? { id: db.events.indexOf(e), data: e.data ?? {}, fingerprint: (e.data?.fingerprint as string) ?? null } : null;
  },
  claimApproval: async (_u: string, r: { id: number }) => {
    const e = db.events[r.id];
    if (e.data?.usedAt) return false;
    e.data = { ...e.data, usedAt: "now" };
    return true;
  },
}));

const { buildBoTools } = await import("./swiggy-tools");

const AT = 1797228000; // 14 Dec 2026, 11:30 am IST
let swiggy: { price: number; city: string; eta: string; addresses: string; restaurant: string; dealPrice: number; slots: boolean };
let placed: string[];

beforeEach(() => {
  db.events = [];
  db.failWrites = false;
  placed = [];
  swiggy = {
    price: 100,
    city: "Mumbai",
    eta: "40-45 mins",
    addresses: "Saved (page 1 of 1):\n1. [Work] A Person: 12, Test Road, Mumbai, India. (T) (ID: a1)\n2. [Home] A Person: 9, Other Road, Pune, India (ID: a2)",
    restaurant: "Test Kitchen",
    dealPrice: 25,
    slots: true,
  };
});

async function callTool({ name }: { name: string }) {
  const structured = (v: unknown, extra = {}) => ({ content: [], structuredContent: v, ...extra });
  switch (name) {
    case "get_addresses":
      return { content: [{ type: "text", text: swiggy.addresses }] };
    case "get_cart":
      return structured({
        items: [{ itemName: "Milk", quantity: 1, price: swiggy.price }],
        billBreakdown: { lineItems: [], toPay: { label: "To Pay", value: swiggy.price } },
        selectedAddressDetails: { annotation: "work", city: swiggy.city },
      });
    case "get_food_cart":
      return structured({
        data: {
          restaurant: { deliverySubtitle: `${swiggy.eta} to A Person: 12, Test Road, Mumbai, India. (T)` },
          items: [{ name: "Idli", quantity: 1, total: swiggy.price }],
          pricing: { item_total: swiggy.price, to_pay: swiggy.price },
        },
      });
    case "get_restaurant_details":
      return structured({ restaurant: { name: swiggy.restaurant, address: "0.1 km • 1, Main Road, Bengaluru" } });
    case "get_available_slots": {
      const deals = [
        { itemId: "r-1", slotId: 1, isFree: true, title: "10% off", bookingPrice: 0 },
        { itemId: "r-2", slotId: 1, isFree: false, title: "20% off", bookingPrice: swiggy.dealPrice },
      ];
      return structured({ message: "Found" }, swiggy.slots ? { _meta: { slots: [{ reservationTime: String(AT), deals }] } } : {});
    }
    default:
      placed.push(name);
      return { content: [{ type: "text", text: "ok" }] };
  }
}

const open = (serviceKey: string, tools: string[]): OpenServer =>
  ({
    serviceKey,
    namespace: `swiggy_${serviceKey}`,
    server: {},
    client: { callTool, listTools: async () => ({ tools: tools.map((name) => ({ name, inputSchema: { type: "object", properties: {} } })) }) },
  }) as unknown as OpenServer;

const usage = { inputTokens: { total: 1 }, outputTokens: { total: 1 } };
async function turn(task: string, messages: ModelMessage[], call?: { tool: string; input: object }) {
  const built = await buildBoTools([open("food", ["place_food_order"]), open("im", ["checkout", "brand_new_write"]), open("dineout", ["book_table", "create_cart"])], {
    userId: "u",
    taskId: task,
    approvalSecret: "s".repeat(32),
  });
  const s = streamText({
    model: new MockLanguageModelV4({
      doStream: async () =>
        ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              ...(call
                ? [{ type: "tool-call", toolCallId: "c1", toolName: call.tool, input: JSON.stringify(call.input) }]
                : [{ type: "text-start", id: "t" }, { type: "text-delta", id: "t", delta: "done" }, { type: "text-end", id: "t" }]),
              { type: "finish", finishReason: { unified: call ? "tool-calls" : "stop", raw: undefined }, usage },
            ],
          }),
        }) as never,
    }),
    messages,
    tools: built.tools,
    toolApproval: built.toolApproval as never,
    experimental_toolApprovalSecret: "s".repeat(32),
  });
  const r = { content: await s.content, text: await s.text, response: await s.response };
  return { r, built };
}

const ASK: ModelMessage[] = [{ role: "user", content: "go" }];
async function ask(tool: string, input: object) {
  const { r } = await turn("t1", ASK, { tool, input });
  const parts = r.content as { type: string; approvalId?: string; reason?: string; requestReason?: string; isAutomatic?: boolean }[];
  const req = db.events.some((e) => e.kind === "approval_requested") ? parts.find((p) => p.type === "tool-approval-request") : undefined;
  return { req, all: JSON.stringify(parts), messages: [...ASK, ...r.response.messages] };
}
const approve = (messages: ModelMessage[], approvalId: string, task = "t1") =>
  turn(task, [...messages, { role: "tool", content: [{ type: "tool-approval-response", approvalId, approved: true }] }]);

const CHECKOUT = { addressId: "a1", paymentMethod: "Cash" };
const TABLE = { restaurantId: "r", itemId: "r-1", slotId: 1, reservationTime: AT, guestCount: 2, latitude: 1, longitude: 2 };

test("an unchanged cart is placed, and the card shows the saved address", async () => {
  const a = await ask("swiggy_im__checkout", CHECKOUT);
  expect(a.all).toContain("Work · 12, Test Road, Mumbai");
  expect(a.all).not.toContain("A Person");
  await approve(a.messages, a.req!.approvalId!);
  expect(placed).toEqual(["checkout"]);
});

test("a new ETA does not block a food order", async () => {
  const a = await ask("swiggy_food__place_food_order", CHECKOUT);
  swiggy.eta = "55-60 mins";
  await approve(a.messages, a.req!.approvalId!);
  expect(placed).toEqual(["place_food_order"]);
});

test.each([
  ["price", () => (swiggy.price = 900)],
  ["cart address", () => (swiggy.city = "Pune")],
  ["saved address", () => (swiggy.addresses = swiggy.addresses.replace("12, Test Road", "99, Far Road"))],
])("a changed %s is not placed", async (_n, change) => {
  const a = await ask("swiggy_im__checkout", CHECKOUT);
  change();
  await approve(a.messages, a.req!.approvalId!);
  expect(placed).toEqual([]);
});

test("an answer with no recorded request on this task is refused, even for an unchanged cart", async () => {
  const a = await ask("swiggy_im__checkout", CHECKOUT);
  const { r } = await approve(a.messages, a.req!.approvalId!, "t2");
  expect(placed).toEqual([]);
  expect(db.events.filter((e) => e.task === "t2")).toEqual([]);
  expect(r.text).toBe("done");
});

test("one approval places one order or booking, however often it is sent", async () => {
  for (const [tool, input, name] of [
    ["swiggy_im__checkout", CHECKOUT, "checkout"],
    ["swiggy_dineout__book_table", TABLE, "book_table"],
  ] as const) {
    db.events = [];
    placed = [];
    const a = await ask(tool, input);
    await Promise.all([approve(a.messages, a.req!.approvalId!), approve(a.messages, a.req!.approvalId!)]);
    await approve(a.messages, a.req!.approvalId!);
    expect(placed).toEqual([name]);
    expect(db.events.filter((e) => e.kind === "error")).toHaveLength(2);
  }
});

test("no card when the request cannot be recorded, or the address is not the user's", async () => {
  db.failWrites = true;
  expect((await ask("swiggy_im__checkout", CHECKOUT)).all).toContain("Could not save this approval");
  db.failWrites = false;
  expect((await ask("swiggy_im__checkout", { addressId: "someone-else" })).all).toContain("not one of the user's saved");
  expect(db.events).toEqual([]);
});

test("a booking card names the place, time and price, and any change blocks it", async () => {
  const a = await ask("swiggy_dineout__book_table", TABLE);
  for (const t of ["Test Kitchen", "1, Main Road, Bengaluru", "14 December 2026", "2 guests", "10% off", "Free booking"]) expect(a.all).toContain(t);
  swiggy.restaurant = "Somewhere Else";
  await approve(a.messages, a.req!.approvalId!);
  expect(placed).toEqual([]);
  swiggy.restaurant = "Test Kitchen";
  await approve(a.messages, a.req!.approvalId!);
  expect(placed).toEqual(["book_table"]);
});

test("a paid deal shows its price, and has no card without one", async () => {
  const paid = { ...TABLE, itemId: "r-2", cartType: "DEAL_TICKET_PURCHASE" };
  expect((await ask("swiggy_dineout__create_cart", paid)).all).toContain("₹25");
  db.events = [];
  expect((await ask("swiggy_dineout__book_table", { ...TABLE, itemId: "r-2" })).all).toContain("paid deal");
  swiggy.slots = false;
  expect((await ask("swiggy_dineout__create_cart", paid)).all).toContain("price from Swiggy");
  expect(db.events).toEqual([]);
});

test("a write tool we have not listed is never offered", async () => {
  const { built } = await turn("t1", ASK);
  expect(Object.keys(built.tools)).not.toContain("swiggy_im__brand_new_write");
});
