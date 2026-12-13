/**
 * Bo's Swiggy tools: every tool on the user's open Swiggy MCP servers, each
 * wrapped with lib/bo/policy.ts, plus the SDK `toolApproval` callback that
 * enforces it.
 *
 * HOW AN ORDER IS PROTECTED (end to end):
 *   1. The model calls place_food_order / checkout / book_table / create_cart.
 *   2. toolApproval answers "user-approval". It first reads what the user will
 *      approve from Swiggy (the live cart and the saved address, or the table's
 *      restaurant, time and price): the card shows that, and a fingerprint of it
 *      is stored on the task (approval_requested event). If anything the user
 *      needs to see is missing, or the event cannot be stored, there is no card.
 *   3. The SDK signs the request with BO_APPROVAL_SECRET (HMAC). The client
 *      can only answer it; a forged, edited or unsigned approval is rejected
 *      by the SDK before execute ever runs (proved in the Phase 2 prototype).
 *   4. On the user's tap the next request carries the signed approval;
 *      execute reads it all again and refuses unless it still matches the
 *      fingerprint the user saw. An answer whose request was not recorded on
 *      THIS task is refused: there is nothing to compare it with. The approval
 *      is then used up (claimApproval) before Swiggy is called, so a resent or
 *      doubled request cannot place it twice.
 * Without BO_APPROVAL_SECRET nothing that needs approval can run at all.
 *
 * Swiggy payloads are returned to the model but never stored: events keep
 * the tool name and an outcome, nothing from the response. Big ones are
 * compacted first (lib/bo/trim.ts).
 *
 * WHICH TOOLS A STEP SEES (activeToolNames): all 40 definitions are ~62k
 * characters, re-sent on every step. A step sees only each service's way in
 * (ENTRY) until Bo has used a service; from then on, that service's full set
 * plus the other services' way in, so it can still switch.
 */

import { jsonSchema, tool, type ToolApprovalStatus } from "ai";
import type { OpenServer } from "@/lib/mcp/client";
import { toolAllowed } from "@/lib/mcp/client";
import { mcpErrorKind } from "@/lib/mcp/errors";
import { sanitizeToolSchema } from "@/lib/mcp/schema";
import { decide, PLACES_ORDER, type ToolDecision } from "@/lib/bo/policy";
import { bookingSummary, cartBill, cartFingerprint, cartJson, cartLooksEmpty, cartSummary, hash, resultText, savedAddress, slotDate, type CartBill } from "@/lib/bo/approval";
import { addTaskEvent, claimApproval, findApprovalRequest, getTask, logId, updateTask, type TaskMode } from "@/lib/bo/tasks";
import { compactToolResult } from "@/lib/bo/trim";
import { paymentLink, paymentShape, pendingPayment } from "@/lib/bo/follow";
import type { BoDevice } from "@/lib/bo/prompt";
import { AFTER_BOOKING } from "@/lib/bo/ride-tools";

const NOT_PLACED_YET = "NOT placed yet: Swiggy is waiting for the user's payment.";

const ALREADY_USED =
  "This approval was already used once, so it was not sent to Swiggy again. The first time may have gone through: check the user's orders or bookings before offering to do it again.";

/** The cart each order tool places, per Swiggy service. */
const CART_TOOL: Record<string, string> = { food: "get_food_cart", im: "get_cart" };
const MODE_FOR: Record<string, TaskMode> = { food: "order", im: "grocery", dineout: "dine_in" };
/** Each service's way in: what a step sees for a service Bo has not used yet. */
const ENTRY: Record<string, Set<string>> = {
  food: new Set(["get_addresses", "search_restaurants", "search_menu", "get_food_orders"]),
  im: new Set(["get_addresses", "search_products", "your_go_to_items"]),
  dineout: new Set(["search_restaurants_dineout"]),
};

interface ToolMeta {
  service: string;
  bare: string;
  decision: ToolDecision;
  open: OpenServer;
}

/** Shape of the approval reason the Approval card reads (JSON in requestReason). */
export interface ApprovalReason {
  action: string;
  service: string;
  /** Fallback text, used only when there is no structured bill. */
  summary: string;
  bill?: CartBill;
}

export interface BoToolContext {
  userId: string;
  taskId: string;
  /** null = approvals cannot be signed, so approval tools are denied. */
  approvalSecret: string | null;
  /** The device the user is paying from; null when the client didn't say. */
  device?: BoDevice | null;
  /** Called when an order is waiting on a UPI payment (saved on the task). */
  onPaymentPending?: () => void;
}

/** The names the system prompt (ERRORS) and the step trace know. */
const ERROR_CODE = { reconnect: "swiggy_reconnect_required", busy: "rate_limited", error: "tool_error" } as const;

function errorResult(err: unknown) {
  const msg = err instanceof Error ? err.message.slice(0, 200) : "tool_error";
  return { error: ERROR_CODE[mcpErrorKind(err)], message: msg };
}

type Args = Record<string, unknown>;
/** What the card shows and what proves it has not changed, or why there can be no card. */
type Approvable = { summary: string; bill: CartBill | null; fingerprint: string } | { refuse: string };

/** The saved address the order tool was given, from Swiggy's own list. */
async function readAddress(meta: ToolMeta, addressId: string): Promise<{ address: string | null; listed: boolean }> {
  let listed = false;
  for (let page = 1; page <= 5; page++) {
    const text = resultText(await meta.open.client.callTool({ name: "get_addresses", arguments: page > 1 ? { page } : {} }));
    const found = savedAddress(text, addressId);
    listed ||= found.listed;
    if (found.address || page >= Number(text.match(/page \d+ of (\d+)/i)?.[1] ?? 1)) return { address: found.address, listed };
  }
  return { address: null, listed };
}

/** Food's get_food_cart REQUIRES the delivery addressId (it prices delivery
 *  from it) — the same one the order tool was called with; Instamart's
 *  get_cart takes no arguments. */
async function readOrder(meta: ToolMeta, args: Args): Promise<Approvable> {
  const addressId = typeof args.addressId === "string" ? args.addressId : "";
  const [r, ship] = await Promise.all([
    meta.open.client.callTool({ name: CART_TOOL[meta.service], arguments: meta.service === "food" && addressId ? { addressId } : {} }),
    readAddress(meta, addressId),
  ]);
  const text = resultText(r);
  const bill = cartBill(cartJson(r, text));
  if (cartLooksEmpty(text, bill)) return { refuse: "The Swiggy cart is empty. Add items first." };
  if (ship.listed && !ship.address) return { refuse: "That addressId is not one of the user's saved Swiggy addresses. Call get_addresses and use one from the list." };
  // Swiggy's list in a format we cannot read: the cart's own address will do.
  const deliverTo = ship.address ?? bill?.deliverTo ?? null;
  if (!deliverTo) return { refuse: "Could not read the delivery address to show it to the user. Try again." };
  // Never ask for approval of a bill the user cannot see.
  const summary = bill ? "" : cartSummary(text);
  if (bill ? !bill.toPay : !/₹\s?\d/.test(summary)) return { refuse: "Could not read Swiggy's bill to show it to the user. Try again." };
  return {
    summary: bill ? "" : `Deliver to ${deliverTo}\n\n${summary}`,
    bill: bill && { ...bill, deliverTo },
    fingerprint: cartFingerprint(text, bill, deliverTo),
  };
}

async function readBooking(meta: ToolMeta, args: Args): Promise<Approvable> {
  const { restaurantId, latitude, longitude } = args;
  const date = slotDate(args.reservationTime);
  const at = { restaurantId, latitude, longitude };
  const [details, slots] = await Promise.all([
    meta.open.client.callTool({ name: "get_restaurant_details", arguments: at }),
    date ? meta.open.client.callTool({ name: "get_available_slots", arguments: { ...at, date } }) : null,
  ]);
  const b = bookingSummary(meta.bare, args, details, slots);
  return "refuse" in b ? b : { summary: b.summary, bill: null, fingerprint: hash(b.summary) };
}

/** Everything the user has to see before saying yes, read from Swiggy now. */
const readApprovable = (meta: ToolMeta, args: Args) =>
  PLACES_ORDER.has(`${meta.service}.${meta.bare}`) ? readOrder(meta, args) : readBooking(meta, args);

/** Is this tool call already in the conversation, i.e. is this the user's answer to its card? */
const alreadyAsked = (messages: ReadonlyArray<{ role: string; content: unknown }>, toolCallId: string) =>
  messages.some(
    (m) =>
      m.role === "assistant" &&
      Array.isArray(m.content) &&
      m.content.some((c: { type?: string; toolCallId?: string }) => c.type === "tool-call" && c.toolCallId === toolCallId)
  );

export async function buildBoTools(open: OpenServer[], ctx: BoToolContext) {
  const meta = new Map<string, ToolMeta>();
  // The SDK's tool union does not survive a Record<> well; cast at the boundary.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tools: Record<string, any> = {};

  for (const o of open) {
    const list = await o.client.listTools();
    for (const t of list.tools) {
      if (!toolAllowed(o.server, t.name)) continue;
      const decision = decide(o.serviceKey, t.name, t.annotations?.readOnlyHint === true);
      // Denied tools are not offered at all; the model cannot ask for them.
      if (decision.kind === "deny") continue;
      const name = `${o.namespace}__${t.name}`;
      const m: ToolMeta = { service: o.serviceKey, bare: t.name, decision, open: o };
      meta.set(name, m);

      tools[name] = tool({
        description: `[${o.serviceKey}] ${t.description ?? ""}`.slice(0, 1024),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        inputSchema: jsonSchema(sanitizeToolSchema(t.inputSchema) as any),
        execute: async (rawArgs: unknown, { toolCallId }: { toolCallId: string }) => {
          const args = (rawArgs ?? {}) as Record<string, unknown>;
          const key = `${m.service}.${m.bare}`;

          if (m.decision.kind === "approve") {
            // Reaching execute means the SDK verified a signed user approval.
            const request = await findApprovalRequest(ctx.userId, ctx.taskId, toolCallId);
            if (!request?.fingerprint) return { aborted: true, reason: "not_approved" };
            let now: Approvable;
            try {
              now = await readApprovable(m, args);
            } catch (err) {
              return errorResult(err);
            }
            if ("refuse" in now || now.fingerprint !== request.fingerprint) {
              const order = PLACES_ORDER.has(key);
              const reason = order ? "cart_changed" : "booking_changed";
              await addTaskEvent(ctx.userId, ctx.taskId, "error", { tool: key, summary: reason });
              return {
                aborted: true,
                reason,
                note: order
                  ? "The cart or the address changed after the user approved it. Nothing was ordered. Show the new cart and ask again."
                  : "The table's details or price changed after the user approved them. Nothing was booked. Check the slots and ask again.",
              };
            }
            if (!(await claimApproval(ctx.userId, request))) {
              await addTaskEvent(ctx.userId, ctx.taskId, "error", { tool: key, summary: "already_used" });
              return { aborted: true, reason: "already_used", note: ALREADY_USED };
            }
            await addTaskEvent(ctx.userId, ctx.taskId, "approval_granted", { tool: key, data: { toolCallId } });
            await updateTask(ctx.userId, ctx.taskId, { status: "executing" }).catch(() => {});
          }

          try {
            const r = await m.open.client.callTool({ name: m.bare, arguments: args });
            const text = resultText(r);
            const failed = (r as { isError?: boolean }).isError === true;
            const places = PLACES_ORDER.has(key) || key === "dineout.book_table";
            await addTaskEvent(ctx.userId, ctx.taskId, "tool_result", {
              tool: key,
              summary: failed ? "error" : "ok",
              ...(places ? { data: paymentShape(r) } : {}),
            });
            let payUrl: string | null = null;
            let pending = false;
            let paymentKey: string | undefined;
            if (!failed && places) {
              pending = /PENDING_PAYMENT/.test(text + JSON.stringify(r.structuredContent ?? ""));
              if (pending) payUrl = paymentLink(r);
              // A UPI order: save what the payment watcher needs (lib/bo/follow.ts).
              const watch = pending ? pendingPayment(m.service, r, text.match(/To Pay[^₹]*(₹\s?[\d,.]+)/i)?.[1]) : null;
              const task = watch ? await getTask(ctx.userId, ctx.taskId).catch(() => null) : null;
              await updateTask(ctx.userId, ctx.taskId, {
                status: pending ? "awaiting_payment" : "tracking",
                ...(watch && task ? { plan: { ...task.plan, payment: watch } } : {}),
              }).catch(() => {});
              if (watch && task) {
                paymentKey = watch.startedAt;
                ctx.onPaymentPending?.();
              }
            }
            if (!failed && m.bare === "confirm_order") {
              await updateTask(ctx.userId, ctx.taskId, { status: "tracking" }).catch(() => {});
            }
            // An error must not read as success on the card or the status strip.
            if (failed) return { error: compactToolResult(r) };
            // The Approval card's Pay button reads payUrl (structured data doesn't survive compaction).
            if (pending) return { ...(payUrl ? { payUrl } : {}), ...(paymentKey ? { paymentKey } : {}), orderState: NOT_PLACED_YET, result: compactToolResult(r) };
            const result = compactToolResult(r);
            if (key !== "dineout.book_table") return result;
            return typeof result === "string" ? `${result}\n\n${AFTER_BOOKING}` : { result, next: AFTER_BOOKING };
          } catch (err) {
            await addTaskEvent(ctx.userId, ctx.taskId, "tool_result", { tool: key, summary: "error" });
            return errorResult(err);
          }
        },
      });
    }
  }

  const toolApproval = async ({
    toolCall,
    messages,
  }: {
    toolCall: { toolName: string; toolCallId: string; input: unknown };
    messages: ReadonlyArray<{ role: string; content: unknown }>;
  }): Promise<ToolApprovalStatus> => {
    const m = meta.get(toolCall.toolName);
    if (!m) return { type: "denied", reason: "Unknown tool." };
    if (m.decision.kind === "run") return undefined;
    if (m.decision.kind === "deny") return { type: "denied", reason: m.decision.reason };

    if (!ctx.approvalSecret) {
      return { type: "denied", reason: "Approvals are switched off right now, so Bo cannot order or book." };
    }

    const key = `${m.service}.${m.bare}`;
    const args = (toolCall.input ?? {}) as Record<string, unknown>;

    // A UPI app cannot open on a computer, so the order could never be paid.
    if (ctx.device === "desktop" && PLACES_ORDER.has(key) && /upi/i.test(String(args.paymentMethod ?? "")) && args.intentApp) {
      return { type: "denied", reason: "Not the user's choice and not an error: UPI apps cannot open on a computer. Call this tool again with generateUPIQR true and no intentApp." };
    }

    // The SDK calls this again on the turn that carries the user's answer.
    // The request (and the cart fingerprint the user saw) is recorded once;
    // a re-read here would replace it with the cart as it is NOW and defeat
    // the cart_changed check in execute.
    try {
      if (await findApprovalRequest(ctx.userId, ctx.taskId, toolCall.toolCallId)) return { type: "user-approval" };
    } catch {
      return { type: "denied", reason: "Could not check this approval. Try again." };
    }

    // Answered, but never recorded on this task (the write failed, or the card
    // is from another task): recording it now would approve today's cart, not
    // the one on the card.
    if (alreadyAsked(messages, toolCall.toolCallId)) {
      return { type: "denied", reason: "Not the user's choice: this card is out of date, so nothing was placed. Check the current details and call the tool again for a new card." };
    }

    let shown: Approvable;
    try {
      shown = await readApprovable(m, args);
    } catch (err) {
      console.error(`bo[${logId(ctx.userId)}] read for approval failed:`, err instanceof Error ? err.message.slice(0, 200) : err);
      const kind = mcpErrorKind(err);
      return { type: "denied", reason: kind === "error" ? "Could not read the details from Swiggy to show them to the user. Try again." : ERROR_CODE[kind] };
    }
    if ("refuse" in shown) return { type: "denied", reason: shown.refuse };
    const { summary, bill, fingerprint } = shown;

    const recorded = await addTaskEvent(ctx.userId, ctx.taskId, "approval_requested", {
      tool: key,
      summary: m.decision.action,
      data: { toolCallId: toolCall.toolCallId, fingerprint },
    });
    if (!recorded) return { type: "denied", reason: "Could not save this approval. Nothing was placed. Try again." };
    await updateTask(ctx.userId, ctx.taskId, {
      status: "awaiting_approval",
      ...(MODE_FOR[m.service] ? { mode: MODE_FOR[m.service] } : {}),
    }).catch(() => {});

    const reason: ApprovalReason = { action: m.decision.action, service: m.service, summary, ...(bill ? { bill } : {}) };
    return { type: "user-approval", reason: JSON.stringify(reason) };
  };

  /** The Swiggy service a tool name belongs to ("food" / "im" / "dineout"). */
  const serviceOf = (toolName: string): string | null => meta.get(toolName)?.service ?? null;

  /** The tools a step sees, given the service Bo is working in (null = none yet). */
  const activeToolNames = (focus: string | null): string[] => {
    const names: string[] = [];
    const sharedSeen = new Set<string>();
    for (const [name, m] of meta) {
      if (m.service === focus) {
        names.push(name);
        sharedSeen.add(m.bare);
      }
    }
    for (const [name, m] of meta) {
      if (m.service === focus || !ENTRY[m.service]?.has(m.bare)) continue;
      // get_addresses is on both Food and Instamart: one copy is enough.
      if (sharedSeen.has(m.bare)) continue;
      sharedSeen.add(m.bare);
      names.push(name);
    }
    return names;
  };

  return { tools, toolApproval, count: meta.size, serviceOf, activeToolNames };
}
