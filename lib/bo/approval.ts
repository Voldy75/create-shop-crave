/**
 * What the user approves, and proof it has not changed since.
 *
 * Swiggy's cart tools answer with instructions for the model, then the cart
 * as JSON, also sent as `structuredContent` (Instamart get_cart, measured
 * 2026-10-28). The first card showed that text raw — model instructions, the
 * user's phone number and map coordinates, cut off before the total. So:
 *
 *   bill         Swiggy's own items, fee lines, "To Pay" and the address
 *                label, lifted field by field from the cart JSON. Bo never
 *                writes the bill; Swiggy does. No phone, coordinates or ids.
 *   summary      fallback text when a cart has no JSON: Swiggy's text with
 *                the model instructions dropped.
 *   fingerprint  a hash over the parts that matter for money — every ₹ amount,
 *                every id, every quantity — in order, and the address. ETAs, greetings and
 *                offer copy can change between the tap and the order without
 *                a false alarm; a changed item, quantity, fee, total or address
 *                cannot. A booking's fingerprint is over its whole card text.
 *
 * The fingerprint is stored with the approval request (agent_task_events) and
 * re-checked against a FRESH cart immediately before the order is placed. If
 * Bo, Swiggy or the user (in the Swiggy app) changed the cart in between, the
 * order is not placed and the user is asked again.
 *
 * Pure: no I/O.
 */

import { createHash } from "node:crypto";

const SUMMARY_MAX = 1200;

/** Swiggy's bill as the Approval card renders it. Strings are Swiggy's own. */
export interface CartBill {
  items: { name: string; variant?: string; qty: number; price?: string; mrp?: string; available: boolean }[];
  lines: { label: string; value: string }[];
  toPay: { label: string; value: string } | null;
  /** The restaurant, when Swiggy names it on the cart. */
  from?: string;
  /** Where the order goes. From cartBill: the cart's own address; the card gets
   *  the saved address the order tool was given (lib/bo/swiggy-tools.ts). */
  deliverTo: string | null;
  /** "40-45 mins". Changes on its own, so it is not in the fingerprint. */
  eta?: string;
}

/** Text content of an MCP tool result. */
export function resultText(result: unknown): string {
  const content = (result as { content?: unknown })?.content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((c): c is { type: "text"; text: string } => !!c && c.type === "text" && typeof c.text === "string")
    .map((c) => c.text)
    .join("\n");
}

/** The cart object: `structuredContent` when Swiggy sends it, else the JSON
 *  block at the end of the text. null when neither is there. */
export function cartJson(result: unknown, text = resultText(result)): Record<string, unknown> | null {
  const sc = (result as { structuredContent?: unknown })?.structuredContent;
  if (sc && typeof sc === "object" && !Array.isArray(sc)) return sc as Record<string, unknown>;
  const at = text.indexOf("\n{");
  if (at < 0) return null;
  try {
    const v = JSON.parse(text.slice(at + 1));
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : undefined;
const pick = (o: Record<string, unknown>, keys: string[]) => keys.map((k) => str(o[k])).find((v) => v !== undefined);
const rupees = (v: string | undefined) => (v === undefined ? undefined : /₹/.test(v) ? v : `₹${v}`);
const trimIndia = (v: string) => v.replace(/,\s*India\.?(\s*\(.*\))?$/, "").trim();
const titleCase = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();

/**
 * The bill from a cart object. Tolerant of field names, because only the
 * Instamart shape has been measured; Food carts are read with the same
 * fallbacks. null when there are no items — the card then uses `summary`.
 */
// Food's `pricing` object: field → label, in bill order. Unknown numeric
// fields are still shown, so a new Swiggy fee is never hidden.
const FOOD_PRICING: [string, string][] = [
  ["item_total", "Item total"],
  ["packing_charges", "Packing charges"],
  ["delivery_charge", "Delivery fee"],
  ["platform_fee", "Platform fee"],
  ["taxes_and_charges", "Taxes and charges"],
  ["coupon_discount", "Coupon discount"],
  ["discount", "Discount"],
];
const money = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function cartBill(input: Record<string, unknown> | null): CartBill | null {
  if (!input) return null;
  // Food wraps the cart in `data`; Instamart does not.
  const cart = input.data && typeof input.data === "object" && !Array.isArray(input.data) ? (input.data as Record<string, unknown>) : input;
  const rawItems = Array.isArray(cart.items) ? cart.items : Array.isArray(cart.cartItems) ? cart.cartItems : [];
  const items = rawItems
    .filter((i): i is Record<string, unknown> => !!i && typeof i === "object")
    .map((i) => {
      const qty = Number(i.quantity ?? i.qty ?? 1);
      const price = rupees(pick(i, ["discountedFinalPrice", "final_price", "finalPrice", "totalPrice", "offerPrice", "price", "total"]));
      const mrp = rupees(pick(i, ["mrp"]));
      return {
        name: pick(i, ["itemName", "name", "displayName", "title"]) ?? "Item",
        variant: pick(i, ["itemVariant", "variant", "quantityDescription", "variantName"]),
        qty: Number.isFinite(qty) && qty > 0 ? qty : 1,
        price,
        mrp: mrp && mrp !== price ? mrp : undefined,
        available: i.isInStockAndAvailable !== false && i.inStock !== false && i.in_stock !== 0,
      };
    });
  if (!items.length) return null;

  const bd = (cart.billBreakdown ?? cart.bill ?? {}) as Record<string, unknown>;
  let lines = (Array.isArray(bd.lineItems) ? bd.lineItems : [])
    .filter((l): l is Record<string, unknown> => !!l && typeof l === "object")
    .map((l) => ({ label: str(l.label) ?? "", value: rupees(str(l.value)) ?? "" }))
    .filter((l) => l.label && l.value);
  const pricing = (cart.pricing && typeof cart.pricing === "object" ? cart.pricing : null) as Record<string, unknown> | null;
  if (!lines.length && pricing) {
    const known = new Set([...FOOD_PRICING.map(([k]) => k), "to_pay", "delivery_charge_strikeoff"]);
    const extra = Object.keys(pricing)
      .filter((k) => !known.has(k))
      .map((k): [string, string] => [k, titleCase(k.replace(/_/g, " "))]);
    lines = [...FOOD_PRICING, ...extra]
      .filter(([k]) => typeof pricing[k] === "number" && pricing[k] !== 0)
      .map(([k, label]) => {
        const n = pricing[k] as number;
        const off = /discount/.test(k) && n > 0 ? -n : n;
        return { label, value: off < 0 ? `−${money(-off)}` : money(off) };
      });
  }
  const tp = (bd.toPay ?? null) as Record<string, unknown> | null;
  const total =
    rupees(str(tp?.value)) ??
    (typeof pricing?.to_pay === "number" ? money(pricing.to_pay) : undefined) ??
    rupees(pick(cart, ["cartTotalAmount", "toPay", "total"]));
  const toPay = total ? { label: str(tp?.label) ?? "To Pay", value: total } : null;

  const addr = (cart.selectedAddressDetails ?? cart.address ?? null) as Record<string, unknown> | null;
  const label = addr ? str(addr.annotation) ?? str(addr.category) : undefined;
  const where = addr ? [str(addr.area), str(addr.city)].filter(Boolean).join(", ") : "";
  const restaurant = cart.restaurant as Record<string, unknown> | undefined;
  let eta: string | undefined;
  let deliverTo = label || where ? [label && titleCase(label), where].filter(Boolean).join(" · ") : null;
  if (!deliverTo) {
    // Food: "40-45 mins to <Name>: <address>". Keep the ETA and address,
    // drop the name; the user approves where it goes, as Swiggy asks.
    const sub = str(restaurant?.deliverySubtitle);
    const m = sub?.match(/^(.*?)\s+to\s+(?:[^:]{1,60}:\s*)?(.+)$/);
    if (m) {
      deliverTo = trimIndia(m[2]);
      eta = m[1];
    }
  }
  const from = str(restaurant?.name);

  return { items, lines, toPay, deliverTo, ...(from ? { from } : {}), ...(eta ? { eta } : {}) };
}

export function cartSummary(text: string): string {
  // Keep Swiggy's words, drop what is for the model: the JSON block and the
  // "display this as a table / a widget may be shown" instructions.
  const at = text.indexOf("\n{");
  const prose = (at >= 0 ? text.slice(0, at) : text)
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .filter((para) => !/please display|tabular|widget|get_payment_options|do not list|swiggy one status/i.test(para))
    .join("\n\n");
  const clean = prose.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  return clean.length > SUMMARY_MAX ? `${clean.slice(0, SUMMARY_MAX - 1)}…` : clean;
}

const MONEY = /₹\s?([\d,]+(?:\.\d+)?)/g;
const IDS = /\bID:\s*([\w-]+)/gi;
const QTY = /(?:\bqty|\bquantity|×|\bx)\s*:?\s*(\d+)/gi;

/** Over the bill when Swiggy sent one (names, quantities, every amount, the
 *  cart's address), else over the ₹ amounts, ids and quantities in the text,
 *  plus where the order goes. Both reads of a cart (at the request and before
 *  placing) take the same path. */
export function cartFingerprint(text: string, bill: CartBill | null = null, shipTo: string | null = null): string {
  const grab = (re: RegExp) => Array.from(text.matchAll(re), (m) => m[1].replace(/,/g, ""));
  const basis = bill
    ? JSON.stringify([bill.items.map((i) => [i.name, i.variant, i.qty, i.price]), bill.lines, bill.toPay, bill.deliverTo, shipTo])
    : [grab(MONEY).join(","), grab(IDS).join(","), grab(QTY).join(","), shipTo ?? ""].join("|");
  return hash(basis);
}

/** An empty or unreadable cart cannot be approved. */
export function cartLooksEmpty(text: string, bill: CartBill | null = null): boolean {
  if (bill) return false;
  if (/"cartAbsent"\s*:\s*true/.test(text)) return true;
  return !/₹\s?\d/.test(text) || /cart is empty|no items in (your )?cart/i.test(text);
}

/**
 * The saved address an order goes to, from Swiggy's get_addresses listing:
 * "1. [Work] <Name>: <address> (ID: <id>)". The name is dropped. `listed` says
 * whether the text held any address at all, so "not one of the user's" can be
 * told from "Swiggy changed the format".
 */
export function savedAddress(text: string, addressId: string): { address: string | null; listed: boolean } {
  const rows = Array.from(text.matchAll(/^\s*\d+\.\s*\[([^\]]*)\]\s*(?:[^:\n]{1,60}:\s*)?(.+?)\s*\(ID:\s*(\S+?)\)\s*$/gm));
  const row = rows.find((r) => r[3] === addressId);
  return { address: row ? [row[1].trim(), trimIndia(row[2])].filter(Boolean).join(" · ") : null, listed: rows.length > 0 };
}

/** The India calendar date (YYYY-MM-DD) of a slot, as get_available_slots takes it. */
export function slotDate(reservationTime: unknown): string | null {
  const at = slotMs(reservationTime);
  return at === null ? null : new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function slotMs(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n * (n < 1e12 ? 1000 : 1) : null;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/**
 * The approval card text for a Dineout table or paid deal: restaurant, address,
 * time, guests, deal and price. Bo only picks ids; every fact here is read from
 * Swiggy (get_restaurant_details, and get_available_slots, whose slots come in
 * `_meta`), so a wrong or planted id shows up as the wrong place on the card.
 * `refuse` says why there is nothing safe to approve.
 */
export function bookingSummary(
  tool: string,
  args: Record<string, unknown>,
  details: unknown,
  slotsResult: unknown
): { summary: string } | { refuse: string } {
  if (args.cartType === "DINEOUT") return { refuse: "Bo cannot pay restaurant bills. The user can do that in the Swiggy Dineout app." };
  const place = obj(cartJson(details)?.restaurant);
  const name = str(place.name);
  const where = (str(place.address) ?? str(place.locality))?.replace(/^[\d.]+\s*k?m\s*•\s*/i, "");
  const at = slotMs(args.reservationTime);
  const guests = Number(args.guestCount);
  if (!name || !where || at === null || !(guests > 0)) {
    return { refuse: "Could not read this restaurant, time or guest count from Swiggy to show the user. Check them and try again." };
  }

  const paid = tool === "create_cart" || args.paymentMethod === "UPI";
  const list = obj(obj(slotsResult)._meta).slots ?? cartJson(slotsResult)?.slots;
  let deal: Record<string, unknown> | undefined;
  if (Array.isArray(list)) {
    const deals = list
      .map(obj)
      .filter((s) => slotMs(s.reservationTime) === at)
      .flatMap((s) => (Array.isArray(s.deals) ? s.deals.map(obj) : []));
    deal = deals.find((d) => str(d.itemId) === str(args.itemId) && str(d.slotId) === str(args.slotId));
    if (!deal || deal.soldOut === true) return { refuse: "That slot is no longer open. Get the available slots again and pick another." };
  }
  const price = Number(deal?.bookingPrice);
  if (paid && !(price > 0)) return { refuse: "Could not read this deal's price from Swiggy. The user can book it in the Swiggy Dineout app, or pick a free slot." };
  if (!paid && deal && (deal.isFree !== true || price > 0)) return { refuse: "This is a paid deal: start it with create_cart, then book with UPI." };

  const when = new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full", timeStyle: "short" });
  return {
    summary: [
      name,
      where,
      "",
      when,
      `${guests} ${guests === 1 ? "guest" : "guests"}`,
      ...(str(deal?.title) ? [str(deal?.title)] : []),
      paid ? `Booking price: ${money(price)}. Swiggy shows the final amount before you pay.` : "Free booking, nothing to pay now",
    ].join("\n"),
  };
}

export function hash(basis: string): string {
  return createHash("sha256").update(basis).digest("hex").slice(0, 32);
}
