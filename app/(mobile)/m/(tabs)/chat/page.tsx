"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ORDERING_OFF, consumeChatHandoff, peekChatHandoff, prefillText } from "@/lib/chat-handoff";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { chatErrorText, messageText } from "@/lib/ai-messages";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Camera, ArrowUp, History, RotateCcw } from "lucide-react";
import { useUser } from "@/app/context/UserContext";
import { getWeightGoal } from "@/lib/preferences";
import { getStoredBYOK } from "@/lib/byok";
import { setActiveRecipe, setActiveRestaurants } from "@/lib/mobile-handoff";
import { foodImage } from "@/lib/food-images";
import { BoBowl } from "@/components/mascots";
import { CarrotRating } from "@/components/mobile/CarrotRating";
import type { ChatResponse, RecipeData, RestaurantSuggestion } from "@/lib/types";
import { AgentAttribution } from "@/components/SwiggyAttribution";
import { BoReply, boIsShowingWork } from "@/components/bo/BoReply";
import { TaskStatusCard } from "@/components/bo/TaskStatusCard";
import { awaitingPayment, boTaskStatus } from "@/lib/bo/task-status";
import { useTaskFollow } from "@/lib/bo/use-task-follow";
import { latestPaymentKey } from "@/lib/bo/task-status";
import { useFeatureFlags } from "@/lib/feature-flags";
import { createBoTransport, sendAfterApproval } from "@/lib/bo/agent-client";
import { useBoAgentMode } from "@/lib/bo/agent-mode";
import { AgentIntro, AgentSwitch } from "@/components/bo/AgentSwitch";
import { ChatHistorySheet } from "@/components/mobile/ChatHistorySheet";
import { ReportAi } from "@/components/mobile/ReportAi";
import { SwiggyNotice } from "@/components/mobile/SwiggyNotice";
import { askAiConsent } from "@/lib/ai-consent";
import { listConversations, saveConversation, type Conversation } from "@/lib/conversation-history";


/**
 * Chat with Bo — built to the Flow 3 "Chat with Bo (AI)" artboard (1e).
 *
 * Bo is the counterparty, not a UI chrome element: he sits in the header with a
 * live status line, tucks against the bottom-left of every one of his bubbles,
 * and bobs over a three-dot bubble while thinking. The old screen used an empty
 * `.ai-orb` ring for all three, which read as a loading spinner rather than a
 * character.
 *
 * The inline recipe card is the artboard's `.duo` treatment — a photo with a
 * burnt-orange duotone wash and the title laid over it — replacing the previous
 * white card with a separate image block.
 *
 * Wiring to /api/chat (or /api/bo in agent mode) and the recipe/restaurant
 * handoff are unchanged.
 */

const SUGGESTIONS = ["Butter chicken", "Healthy lunch", "Pizza near me", "20-min veg dinner"];
/** With ordering on. These only fill the box: the user sends them. */
const AGENT_SUGGESTIONS = [
  "Order milk, eggs, and bread on Instamart",
  "Order biryani from a top-rated place",
  "Book a DineOut table for 2 tonight",
  "What's in my Instamart cart right now?",
];

const newThreadId = () => `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Bo's header status. Idle copy comes from the artboard. */
const STATUS_IDLE = "Ready when you are";
const STATUS_BUSY = "Stirring ideas…";

export default function MobileChatPage() {
  return (
    <Suspense fallback={null}>
      <ChatInner />
    </Suspense>
  );
}

function extractResponse(content: string): { text: string; data: ChatResponse | null } {
  // The model returns a friendly message + a ```json {…} ``` block.
  const fence = content.match(/```json\s*([\s\S]*?)```/i);
  if (!fence) return { text: content.trim(), data: null };
  let data: ChatResponse | null = null;
  try {
    data = JSON.parse(fence[1]) as ChatResponse;
  } catch {
    data = null;
  }
  const text = content.replace(fence[0], "").trim();
  return { text, data };
}

function ChatInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { userName, location, dietaryPreferences, favoriteCuisines } = useUser();

  // Only an in-app button (lib/chat-handoff) can send or pick agent mode; text
  // from a plain link just fills the message box.
  const [handoff] = useState(() => peekChatHandoff(params?.get("h")));
  const [linkText] = useState(() => prefillText(params?.get("q")));
  /** A past chat to open, from the home screen. It only reads this device's own history. */
  const [linkedThread] = useState(() => params?.get("c") ?? null);
  const [threadId, setThreadId] = useState(newThreadId);
  const [historyOpen, setHistoryOpen] = useState(false);

  // A key entered here — or on web — lifts the free daily cap. Read once at
  // mount from the shared BYOK slots; when present it rides along in the body
  // and `/api/chat` uses it instead of the server key.
  const [byok, setByok] = useState<{ provider: string; apiKey: string } | null>(null);
  useEffect(() => { setByok(getStoredBYOK()); }, []);

  // Free users hitting the daily cap get a 429 ("Add your API key to continue").
  // Web opens a dialog; mobile is route-based, so send them to the 7f key
  // screen with a marker so it can bounce them back to chat once a key is set.
  // Without this the request failed silently and nothing happened on screen.
  const onCapReached = () => router.push("/m/settings/key?from=chat");

  const [chatError, setChatError] = useState<string | null>(null);
  // AI SDK 7: the current body is passed with each send — byok loads after
  // mount, so a body fixed at first render would miss it.
  const [input, setInput] = useState("");
  const buildBody = () => ({
    userContext: { userName, location, dietaryPreferences, favoriteCuisines, weightGoal: getWeightGoal() },
    ...(byok ? { provider: byok.provider, apiKey: byok.apiKey } : {}),
  });
  // Agent mode runs on Bo (/api/bo, signed Approval cards) when bo_agent is
  // on — picked with the "Bo can order" switch under the composer. Without
  // the flag this is always plain chat. Same rule as web chat.
  const flags = useFeatureFlags();
  const boAvailable = !flags.loading && flags.isEnabled("bo_agent");
  const agentPref = useBoAgentMode(handoff?.agent === true, boAvailable);
  const agentMode = agentPref.on;
  const boMode = agentMode;
  const boConn = useMemo(() => (boMode ? createBoTransport() : null), [boMode]);
  const transport = useMemo(
    () => boConn?.transport ?? new DefaultChatTransport({ api: "/api/chat" }),
    [boConn]
  );
  // Only the free cap (429) routes to key entry (detected from the error
  // body below). A BYOK key that is invalid comes back 400 and is left to the
  // generic failure path rather than sending the user in a loop to a screen
  // where their key already sits.
  const { messages, setMessages, sendMessage, regenerate, status, addToolApprovalResponse } = useChat({
    transport,
    // After the user answers an Approval card, continue the task on its own.
    sendAutomaticallyWhen: boMode ? sendAfterApproval : undefined,
    onError: (err) => {
      const msg = err.message || "";
      // Bo's 429 is its own task limit, not the chat cap: a key does not lift it.
      if (boMode) {
        setChatError(chatErrorText(msg));
        return;
      }
      if (msg.includes("Daily limit") || msg.includes("rate_limit") || msg.includes("429")) {
        onCapReached();
        return;
      }
      // Every other failure used to be silent; show the server's message.
      setChatError(chatErrorText(msg));
    },
  });
  const isLoading = status === "submitted" || status === "streaming";
  // Where Bo's task stands, read from the thread (null in plain chat).
  // While a UPI payment is pending the server watches it; poll for the outcome.
  const baseStatus = useMemo(() => (boMode ? boTaskStatus(messages) : null), [boMode, messages]);
  const paymentKey = useMemo(() => latestPaymentKey(messages), [messages]);
  const follow = useTaskFollow(boConn?.taskId() ?? null, awaitingPayment(baseStatus), paymentKey);
  const taskStatus = useMemo(() => (boMode ? boTaskStatus(messages, follow) : null), [boMode, messages, follow]);
  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setChatError(null);
    void askAiConsent().then((ok) => {
      if (ok) void sendMessage({ text: t }, { body: buildBody() });
      else setInput((current) => current || t); // not sent: keep what they typed
    });
  };
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;
    send(input);
    setInput("");
  };

  // Save when a turn settles, never mid-stream. The id is stable for the life of
  // a thread, so this updates one entry in place.
  useEffect(() => {
    if (isLoading || messages.length === 0) return;
    saveConversation({
      id: threadId,
      messages: messages.map((m) => ({ id: m.id, role: m.role, content: messageText(m) })),
      agentMode,
    });
  }, [isLoading, messages, threadId, agentMode]);

  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || (!handoff && !linkText)) return;
    // Wait for flags: they decide the route, and whether the saved
    // "Bo can order" choice applies.
    if (handoff && flags.loading) return;
    // Deferred: useChat stops the chat when an effect is torn down, so a send made
    // inside a mount that is immediately undone (StrictMode) would be lost.
    const timer = window.setTimeout(() => {
      arrived.current = true;
      window.history.replaceState({}, "", "/m/chat");
      if (handoff && consumeChatHandoff(handoff) && (!handoff.agent || boMode)) {
        send(handoff.text);
        return;
      }
      setInput((current) => current || (handoff ? handoff.text : linkText));
      if (handoff?.agent && !boMode) setChatError(ORDERING_OFF);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [handoff, linkText, flags.loading, boMode]); // eslint-disable-line react-hooks/exhaustive-deps -- fires once per arrival

  const onOpenRecipe = (r: RecipeData) => { setActiveRecipe(r); router.push("/m/recipe"); };
  /** Bo's recipe card: the recipe screen, or ask Bo for the groceries. */
  const cookActions = { start: onOpenRecipe, ask: (text: string) => { if (!isLoading) send(text); } };
  const onBuyRecipe = (r: RecipeData) => { setActiveRecipe(r); router.push("/m/buy"); };
  const onOpenRestaurants = (s: RestaurantSuggestion) => { setActiveRestaurants(s); router.push("/m/restaurants"); };

  const empty = messages.length === 0;

  // A thread belongs to one mode — Bo's task and Approval cards mean nothing
  // to plain chat — so flipping the switch starts fresh (the transport swaps
  // with boMode, which gives Bo a new task too).
  const setAgentMode = (next: boolean) => {
    if (!empty) startNewThread();
    agentPref.set(next);
  };

  const startNewThread = () => {
    boConn?.resetTask();
    setMessages([]);
    setChatError(null);
    setThreadId(newThreadId());
  };

  const openThread = (c: Conversation) => {
    boConn?.resetTask();
    // Saved threads are plain text, so old Approval cards cannot come back to life.
    setMessages(
      c.messages.map((m): UIMessage => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        parts: [{ type: "text", text: m.content }],
      })),
    );
    setChatError(null);
    setThreadId(c.id);
    if (Boolean(c.agentMode) !== agentMode) agentPref.set(Boolean(c.agentMode));
    setHistoryOpen(false);
  };

  const threadOpened = useRef(false);
  useEffect(() => {
    if (threadOpened.current || !linkedThread) return;
    const timer = window.setTimeout(() => {
      threadOpened.current = true;
      window.history.replaceState({}, "", "/m/chat");
      const found = listConversations().find((c) => c.id === linkedThread);
      if (found) openThread(found);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [linkedThread]); // eslint-disable-line react-hooks/exhaustive-deps -- fires once per arrival

  return (
    /* The artboard pins the conversation between the header and the tab bar
       (`inset:52px 0 86px`). Fixed positioning reproduces that and keeps the
       composer off the keyboard, so only the message list scrolls. */
    <div
      style={{
        position: "fixed",
        top: 0,
        bottom: "calc(86px + env(safe-area-inset-bottom, 0px))",
        left: "50%",
        transform: "translateX(-50%)",
        width: "100%",
        maxWidth: 520,
        display: "flex",
        flexDirection: "column",
        background: "var(--m-cream)",
      }}
    >
      {/* Header — Bo, his status, and a fresh-conversation control */}
      <div
        className="hstack"
        style={{
          padding: "calc(env(safe-area-inset-top, 12px) + 8px) 20px 10px",
          borderBottom: "1.5px solid var(--m-ink-faint)",
          flex: "none",
        }}
      >
        <span
          style={{
            width: 44,
            height: 44,
            borderRadius: "50%",
            background: "var(--m-tint-green)",
            display: "grid",
            placeItems: "center",
            flex: "none",
          }}
        >
          <BoBowl width={32} height={32} />
        </span>
        <span className="vstack grow" style={{ gap: 0 }}>
          <span className="t-h2">Bo{boMode ? " · your food agent" : ""}</span>
          <span className="t-cap" style={{ color: "var(--figure-accent)" }}>
            {isLoading ? STATUS_BUSY : STATUS_IDLE}
          </span>
        </span>
        <button onClick={() => setHistoryOpen(true)} disabled={isLoading} className="icon-btn" style={{ opacity: isLoading ? 0.5 : 1 }} aria-label="Your chats">
          <History width={20} height={20} />
        </button>
        <button onClick={startNewThread} disabled={isLoading} className="icon-btn" style={{ opacity: isLoading ? 0.5 : 1 }} aria-label="New chat">
          <Plus width={20} height={20} />
        </button>
      </div>

      {/* Conversation */}
      <div className="scroll" style={{ flex: 1, padding: "16px 20px 12px" }}>
        {boMode && <SwiggyNotice />}
        {taskStatus && (
          <div style={{ position: "sticky", top: -16, zIndex: 5, marginBottom: 14 }}>
            <TaskStatusCard status={taskStatus} />
          </div>
        )}
        {empty && (
          <div className="vstack" style={{ alignItems: "center", textAlign: "center", gap: 14, paddingTop: boMode && !agentPref.introSeen ? 8 : "14vh" }}>
            {/* First time on: what agent mode means, in the greeting's place. */}
            {boMode && !agentPref.introSeen ? (
              <AgentIntro onDismiss={agentPref.markIntroSeen} />
            ) : (
              <>
                <BoBowl width={72} height={72} style={{ animation: "mm-bob 2.4s ease-in-out infinite" }} />
                <h1 className="t-d2">What are you craving?</h1>
                <p className="t-body-soft" style={{ maxWidth: 270 }}>
                  {boMode
                    ? "I’m your food agent now — I’ll cook it, order it or book it, and check with you before anything is ordered."
                    : "A recipe with shopping links, the best nearby spots, or have Bo order it."}
                </p>
              </>
            )}
            <div className="hstack" style={{ gap: 8, marginTop: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {boMode
                ? AGENT_SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => setInput(s)}>{s}</button>)
                : SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}
            </div>
          </div>
        )}

        {messages.map((m, i) => {
          if (m.role === "user") {
            return (
              <div key={m.id} style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
                <div
                  className="t-body"
                  style={{
                    maxWidth: "82%",
                    background: "var(--m-forest)",
                    color: "var(--m-on-deep)",
                    borderRadius: "20px 20px 6px 20px",
                    padding: "12px 16px",
                  }}
                >
                  {messageText(m)}
                </div>
              </div>
            );
          }
          const { text, data } = extractResponse(messageText(m));
          return (
            /* Bo tucks against the bottom-left of his own bubble stack. */
            <div key={m.id} className="hstack" style={{ gap: 8, alignItems: "flex-end", marginBottom: 14 }}>
              <BoBowl width={30} height={30} style={{ flex: "none" }} />
              <div className="vstack" style={{ flex: 1, gap: 10, minWidth: 0, alignItems: "flex-start" }}>
                {/* The artboard keeps Bo's line and his recipe suggestion in ONE
                    bubble, so the card reads as a single utterance. Only split
                    them when there is no recipe to carry. */}
                {boMode ? (
                  <BoReply
                    parts={m.parts}
                    respond={addToolApprovalResponse}
                    busy={isLoading}
                    active={isLoading && i === messages.length - 1}
                    cook={cookActions}
                    payment={{ result: follow?.payment?.result, latestKey: paymentKey, ask: i === messages.length - 1 ? send : undefined }}
                    renderText={(t, key) => (
                      <div key={key} className="card t-body" style={{ padding: "12px 16px", borderBottomLeftRadius: 6, whiteSpace: "pre-wrap" }}>{t}</div>
                    )}
                  />
                ) : data?.recipe ? (
                  <RecipeCard recipe={data.recipe} text={text} onOpen={onOpenRecipe} onBuy={onBuyRecipe} />
                ) : text ? (
                  <div className="card t-body" style={{ padding: "12px 16px", borderBottomLeftRadius: 6 }}>{text}</div>
                ) : null}
                {!boMode && data?.restaurantSuggestion?.restaurants?.length ? <RestaurantsCard sugg={data.restaurantSuggestion} onMap={onOpenRestaurants} /> : null}
                <AgentAttribution parts={m.parts} />
                {!(isLoading && i === messages.length - 1) && (
                  <div className="hstack" style={{ gap: 18 }}>
                    {/* Plain chat only: asking Bo again could repeat an order step. */}
                    {!boMode && !isLoading && i === messages.length - 1 && (
                      <button
                        className="t-cap hstack"
                        style={{ gap: 6, background: "none", border: "none", padding: "6px 0", color: "var(--figure-accent)", fontWeight: 700 }}
                        onClick={() => {
                          setChatError(null);
                          void askAiConsent().then((ok) => { if (ok) void regenerate({ body: buildBody() }); });
                        }}
                      >
                        <RotateCcw width={14} height={14} aria-hidden /> Try again
                      </button>
                    )}
                    <ReportAi source={boMode ? "bo" : "chat"} content={messageText(m) || m.parts.map((p) => p.type).join(", ")} />
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {chatError && !isLoading && (
          <div className="card hstack" role="alert" style={{ padding: "10px 14px", gap: 10, marginBottom: 14, boxShadow: "none", background: "color-mix(in srgb, var(--m-red) 10%, var(--m-card))" }}>
            <span className="t-cap grow" style={{ color: "var(--text-red)" }}>{chatError}</span>
            <button className="t-cap" onClick={() => setChatError(null)} style={{ background: "none", border: "none", color: "var(--m-ink)", fontWeight: 700 }}>
              Dismiss
            </button>
          </div>
        )}

        {isLoading && !(boMode && messages.at(-1)?.role === "assistant" && boIsShowingWork(messages.at(-1)?.parts)) && (
          <div className="hstack" style={{ gap: 8, alignItems: "flex-end", marginBottom: 14 }}>
            <BoBowl width={36} height={36} style={{ flex: "none", animation: "mm-bob 2.4s ease-in-out infinite" }} />
            <div
              className="card tint-green hstack"
              style={{ boxShadow: "none", padding: "12px 16px", borderBottomLeftRadius: 6, gap: 6 }}
              role="status"
              aria-label="Bo is thinking"
            >
              {[0, 0.15, 0.3].map((d) => (
                <span
                  key={d}
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: "var(--m-forest)",
                    animation: `mm-dot-soft .9s ${d}s ease-in-out infinite`,
                  }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} style={{ padding: boAvailable ? "0 20px 26px" : "0 20px 14px", flex: "none" }}>
        <div className="input">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={boMode ? "What do you feel like eating?" : "Ask Bo anything edible…"}
            style={{ flex: 1, minWidth: 0, background: "none", border: "none", padding: 0, font: "inherit", color: "inherit" }}
          />
          <button
            type="button"
            style={{ background: "none", border: "none", padding: 0, color: "var(--m-ink-soft)", display: "grid", placeItems: "center" }}
            aria-label="Log a meal with the camera"
            onClick={() => router.push("/m/log")}
          >
            <Camera width={19} height={19} />
          </button>
          <button
            type="submit"
            disabled={!input.trim()}
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              border: "none",
              background: input.trim() ? "var(--m-forest)" : "var(--m-cream-2)",
              color: input.trim() ? "var(--m-on-deep)" : "var(--m-ink-soft)",
              display: "grid",
              placeItems: "center",
              marginRight: -8,
              flex: "none",
            }}
            aria-label="Send"
          >
            <ArrowUp width={18} height={18} />
          </button>
        </div>
        {boAvailable && (
          <AgentSwitch on={agentMode} onChange={setAgentMode} connectHref="/m/settings/connections" disabled={isLoading} />
        )}
      </form>

      {historyOpen && (
        <ChatHistorySheet
          currentId={threadId}
          onOpen={openThread}
          onDeleted={(id) => { if (id === threadId) startNewThread(); }}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </div>
  );
}

/**
 * Inline recipe suggestion — the artboard's duotone photo card. The image is
 * keyless (lib/food-images); with no match the `.ph` gradient shows through the
 * same duotone wash, so the card never renders as an empty box.
 */
function RecipeCard({ recipe, text, onOpen, onBuy }: { recipe: RecipeData; text?: string; onOpen: (r: RecipeData) => void; onBuy: (r: RecipeData) => void }) {
  const img = foodImage(recipe.name);
  const nutr = recipe.nutritionEstimate;
  const meta = [recipe.prepTime, recipe.servings ? `${recipe.servings} servings` : null, nutr?.calories]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="card" style={{ padding: "12px 14px", width: "100%", borderBottomLeftRadius: 6 }}>
      {text && <span className="t-body" style={{ display: "block", marginBottom: 10 }}>{text}</span>}
      <div
        className={`duo duo-orange ${img ? "" : "ph ph-saffron"}`}
        style={{
          height: 120,
          borderRadius: 14,
          backgroundImage: img ? `url(${img})` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="duo-body vstack" style={{ justifyContent: "flex-end", padding: 10, gap: 2 }}>
          <span style={{ font: "800 16px/1.05 var(--m-font-display)", color: "var(--m-on-deep)" }}>{recipe.name}</span>
          {meta && <span className="t-cap on-photo-soft">{meta}</span>}
        </div>
      </div>
      <div className="hstack" style={{ marginTop: 10, gap: 8 }}>
        <button className="pill-primary pill-sm grow" onClick={() => onOpen(recipe)}>Cook it</button>
        <button className="pill-secondary pill-sm" onClick={() => onBuy(recipe)}>Buy</button>
      </div>
    </div>
  );
}

/**
 * Inline restaurant suggestion. No artboard covers this in-chat, so it borrows
 * the design's `.row` list-row card and carrot ratings from the Restaurants
 * screen rather than inventing a treatment.
 */
function RestaurantsCard({ sugg, onMap }: { sugg: RestaurantSuggestion; onMap: (s: RestaurantSuggestion) => void }) {
  const list = (sugg.restaurants ?? []).slice(0, 3);
  return (
    <div className="card vstack" style={{ padding: "12px 14px", width: "100%", gap: 8 }}>
      <div className="hstack" style={{ justifyContent: "space-between" }}>
        <span className="t-micro">{list.length} near you</span>
        <button
          onClick={() => onMap(sugg)}
          className="t-cap"
          style={{ background: "none", border: "none", padding: 0, color: "var(--figure-accent)", fontWeight: 700 }}
        >
          Map ›
        </button>
      </div>
      {list.map((r) => (
        <div key={r.name} className="row" style={{ padding: "10px 12px", gap: 10 }}>
          <div className="ph ph-fire" style={{ width: 40, height: 40, borderRadius: "var(--m-r-tile)", flex: "none" }} />
          <div className="vstack grow" style={{ gap: 1, minWidth: 0 }}>
            <span className="t-h2" style={{ fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</span>
            <span className="t-cap">{[r.area, r.priceRange].filter(Boolean).join(" · ")}</span>
          </div>
          <CarrotRating value={Math.round(Number(r.rating) || 4)} size={13} />
        </div>
      ))}
    </div>
  );
}
