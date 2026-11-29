/**
 * Hand a prompt from a button in the app to the chat screen.
 *
 * A message is sent, and Bo's ordering switched on, only by something the user
 * tapped in the app. Text from a URL only fills the message box. A button that should send straight away leaves a one-time record in
 * this module's memory, which a link cannot write. The record is lost on a
 * full page load (a new tab, a refresh), and then the URL's `q` is only
 * prefilled.
 */

export interface ChatHandoff {
  token: string;
  text: string;
  /** Run it as Bo the ordering agent rather than plain chat. */
  agent: boolean;
  at: number;
}

const MAX_AGE_MS = 30_000;
/** The message box is one line: a longer text could hide its end from the user. */
const MAX_PREFILL = 300;

let pending: ChatHandoff | null = null;

/** Plain link to chat with the box filled in. Safe to render as an href. */
export function chatPrefillHref(base: "/chat" | "/m/chat", text: string): string {
  return `${base}?q=${encodeURIComponent(text)}`;
}

/** Call from a click handler; navigate to the returned URL. */
export function startChatHandoff(base: "/chat" | "/m/chat", text: string, opts?: { agent?: boolean }): string {
  const token = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  pending = { token, text, agent: opts?.agent === true, at: Date.now() };
  return `${chatPrefillHref(base, text)}&h=${token}`;
}

/** The hand-off this URL's `h` names, if the app itself just made it. Pure: safe during render. */
export function peekChatHandoff(token: string | null | undefined): ChatHandoff | null {
  if (!token || !pending || pending.token !== token) return null;
  return Date.now() - pending.at <= MAX_AGE_MS ? pending : null;
}

/** Take the hand-off. False if it was already used. */
export function consumeChatHandoff(handoff: ChatHandoff): boolean {
  if (pending !== handoff) return false;
  pending = null;
  return true;
}

/** Text from a URL, made fit for the message box: one line, short enough to read. */
export function prefillText(q: string | null | undefined): string {
  return (q ?? "").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim().slice(0, MAX_PREFILL);
}

/** Shown when a button asked Bo to order but Bo is switched off. */
export const ORDERING_OFF = "Bo can’t order right now. Your request is in the message box if you’d like to just chat about it.";
