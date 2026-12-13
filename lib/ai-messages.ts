import { convertToModelMessages, type ModelMessage, type UIMessage } from "ai";

/** Ceiling for one reply on our key. Far above a normal recipe, thinking included. */
export const MAX_OUTPUT_TOKENS = 32_000;
const MAX_MESSAGES = 60;
const MAX_CHARS = 200_000;

/** What a chat turn is made of. Files and file links are not: nothing in the app sends them here. */
export function isTextOrTool(p: { type?: unknown } | null | undefined): boolean {
  const t = p?.type;
  return typeof t === "string" && (t === "text" || t === "reasoning" || t === "step-start" || t === "dynamic-tool" || t.startsWith("tool-"));
}

/** The newest turns that fit in `maxChars` together; none if the last alone does not. */
export function newestWithin<T>(turns: T[], maxChars: number): T[] {
  let from = turns.length;
  let used = 0;
  while (from > 0) {
    used += JSON.stringify(turns[from - 1]).length;
    if (used > maxChars) break;
    from -= 1;
  }
  return turns.slice(from);
}

/**
 * Chat request messages → model messages, for the AI SDK 7 routes.
 *
 * Clients on AI SDK 7 send UIMessages (`parts: [{ type: "text", text }]`).
 * During a deploy an already-open tab can still send the AI SDK 3 shape
 * (`{ role, content: string }`), so both are accepted. Only user and
 * assistant turns are forwarded — a client cannot inject a system message.
 */
export async function toModelMessages(raw: unknown): Promise<ModelMessage[]> {
  if (!Array.isArray(raw)) return [];
  const turns = raw.filter(
    (m): m is { role: "user" | "assistant" } & Record<string, unknown> =>
      !!m && typeof m === "object" && ((m as { role?: unknown }).role === "user" || (m as { role?: unknown }).role === "assistant")
  );

  const ui: Array<Omit<UIMessage, "id">> = newestWithin(turns.slice(-MAX_MESSAGES), MAX_CHARS).map((m) => {
    if (Array.isArray(m.parts)) return { role: m.role, parts: (m.parts as UIMessage["parts"]).filter(isTextOrTool) };
    const text = typeof m.content === "string" ? m.content : "";
    return { role: m.role, parts: [{ type: "text", text }] };
  });

  return convertToModelMessages(ui.filter((m) => m.parts.length > 0), { ignoreIncompleteToolCalls: true });
}

/** Plain text of a UIMessage (its text parts joined), for screens that render text. */
export function messageText(m: { parts?: ReadonlyArray<{ type: string; text?: string }>; content?: unknown }): string {
  if (Array.isArray(m.parts)) {
    return m.parts
      .filter((p) => p.type === "text" && typeof p.text === "string")
      .map((p) => p.text as string)
      .join("");
  }
  return typeof m.content === "string" ? m.content : "";
}

/**
 * Human text for a chat failure. The SDK puts the response body in
 * err.message: our routes send {error, message} JSON, an in-stream failure
 * carries our own friendly sentence, and anything else (HTML error pages,
 * raw JSON without a message) gets generic copy — never shown verbatim.
 */
export function chatErrorText(raw: string): string {
  const msg = (raw || "").trim();
  try {
    const parsed = JSON.parse(msg) as { error?: unknown; message?: unknown };
    if (parsed && typeof parsed === "object") {
      if (typeof parsed.message === "string" && parsed.message) return parsed.message;
      if (parsed.error === "Unauthorized") return "Sign in to chat with Bo.";
      return "Something went wrong. Please try again.";
    }
  } catch {
    // not JSON
  }
  if (msg && msg.length < 200 && !msg.startsWith("<") && !msg.startsWith("{") && !msg.startsWith("[")) return msg;
  return "Something went wrong. Please try again.";
}
