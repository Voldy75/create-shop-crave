"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, MessageCircle, Info, Send, Loader2, Copy, Utensils, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/app/context/UserContext";
import { getMySubscription } from "@/lib/notifications-client";
import { enableWebPush, disableWebPush, isPushSupported, pushPermission, sendTestPush } from "@/lib/push-client";
import { enrollWhatsApp, disableWhatsApp, sendWhatsAppTest, type JoinInstructions } from "@/lib/whatsapp-client";
import { getSwiggyStatus, startSwiggyAuth, disconnectSwiggy, type SwiggyStatus } from "@/lib/swiggy-client";
import type { NotificationSubscription } from "@/lib/types";
import { StatusPill, type StatusTone } from "@/components/cc/status-pill";
import { IconBadge } from "@/components/cc/icon-badge";

export function NotificationsSection() {
  const { user, hydrated } = useUser();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sub, setSub] = useState<NotificationSubscription | null>(null);
  const [testing, setTesting] = useState(false);
  const [pushSupport, setPushSupport] = useState({ supported: false, permission: "unsupported" });
  const [phoneInput, setPhoneInput] = useState("");
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [joinInstructions, setJoinInstructions] = useState<JoinInstructions | null>(null);
  const [wTesting, setWTesting] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [swiggy, setSwiggy] = useState<SwiggyStatus | null>(null);
  const [swiggyBusy, setSwiggyBusy] = useState(false);

  useEffect(() => {
    setPushSupport({ supported: isPushSupported(), permission: pushPermission() });
    const params = new URLSearchParams(window.location.search);
    if (params.get("connected") === "1") {
      toast("Swiggy connected");
      window.history.replaceState({}, "", "/settings?tab=notifications");
    } else if (params.get("error")) {
      toast(`Swiggy connect failed: ${params.get("error")}`);
      window.history.replaceState({}, "", "/settings?tab=notifications");
    }
    void refreshSwiggy();
  }, []);

  const refreshSwiggy = async () => {
    const status = await getSwiggyStatus();
    setSwiggy(status);
  };

  useEffect(() => {
    if (sub?.whatsappStatus !== "pending") {
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      return;
    }
    pollRef.current = setInterval(async () => {
      const next = await getMySubscription();
      if (next && next.whatsappStatus !== "pending") {
        setSub(next);
        if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
        if (next.whatsappStatus === "active") toast("WhatsApp connected");
      }
    }, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [sub?.whatsappStatus]);

  useEffect(() => {
    if (!hydrated || !user) { setLoading(false); return; }
    let cancelled = false;
    getMySubscription().then((s) => { if (!cancelled) { setSub(s); setLoading(false); } });
    return () => { cancelled = true; };
  }, [user, hydrated]);

  const toggle = async (channel: "webPush" | "whatsapp") => {
    if (!sub && !user) return;
    setSaving(true);
    try {
      if (channel === "webPush") {
        const willEnable = !(sub?.webPushEnabled ?? false);
        if (willEnable) {
          if (!pushSupport.supported) { toast("This browser doesn't support push."); return; }
          const result = await enableWebPush();
          if (!result.ok) { toast(result.reason === "permission_denied" ? "Permission blocked. Allow in site settings." : "Couldn't enable push."); return; }
          setSub(await getMySubscription());
          toast("Web push enabled");
        } else {
          await disableWebPush();
          setSub(await getMySubscription());
          toast("Web push turned off");
        }
        setPushSupport({ supported: isPushSupported(), permission: pushPermission() });
      } else {
        const willEnable = !(sub?.whatsappEnabled ?? false);
        if (willEnable) {
          const result = await enrollWhatsApp();
          if (!result.ok) { toast(result.reason || "Couldn't turn WhatsApp on"); return; }
          setJoinInstructions(result.joinInstructions || null);
          setSub(await getMySubscription());
          if (result.phone) toast(result.joinInstructions ? "Almost there — send your code below" : "WhatsApp turned on");
        } else {
          await disableWhatsApp();
          setSub(await getMySubscription());
          toast("WhatsApp turned off");
        }
      }
    } finally { setSaving(false); }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      const result = await sendTestPush();
      toast(result.ok ? "Test push sent." : `Test failed: ${result.reason}`);
    } finally { setTesting(false); }
  };

  const handleEnroll = async () => {
    setEnrollLoading(true);
    try {
      const result = await enrollWhatsApp(phoneInput);
      if (!result.ok) { toast(result.reason || "Couldn't enroll"); return; }
      setJoinInstructions(result.joinInstructions || null);
      setSub(await getMySubscription());
      toast("Phone saved — now send your code on WhatsApp");
    } finally { setEnrollLoading(false); }
  };

  const handleResendJoin = async () => {
    const result = await enrollWhatsApp();
    if (result.ok) setJoinInstructions(result.joinInstructions || null);
    else toast(result.reason || "Couldn't get your code");
  };

  const handleWhatsAppTest = async () => {
    setWTesting(true);
    try {
      const result = await sendWhatsAppTest();
      if (result.ok) toast("Test WhatsApp sent.");
      else if (result.channelClosed) { toast("Session closed — send your code again."); setSub(await getMySubscription()); }
      else toast(`Test failed: ${result.reason}`);
    } finally { setWTesting(false); }
  };

  const handleSwiggyConnect = async () => {
    setSwiggyBusy(true);
    const result = await startSwiggyAuth();
    if (!result.ok) { toast(`Couldn't start Swiggy auth: ${result.reason}`); setSwiggyBusy(false); }
  };

  const handleSwiggyDisconnect = async () => {
    setSwiggyBusy(true);
    try { await disconnectSwiggy(); await refreshSwiggy(); toast("Swiggy disconnected"); }
    finally { setSwiggyBusy(false); }
  };

  if (!user && hydrated) {
    return <p style={{ fontSize: "13px", color: "var(--m-ink-soft)" }}>Sign in to manage notifications.</p>;
  }

  if (loading) {
    return <div className="animate-pulse h-40 rounded-2xl" style={{ background: "var(--m-card)" }} />;
  }

  return (
    <div className="space-y-4">
      <div className="p-4" style={{ background: "var(--m-card)", border: "1px solid var(--m-ink-faint)", borderRadius: "16px" }}>
        <h2 style={{ fontSize: "15px", fontWeight: 700, color: "var(--m-ink)" }}>Daily nudges</h2>
        <p style={{ fontSize: "12px", color: "var(--m-ink-soft)", marginTop: "4px", lineHeight: 1.5 }}>
          Get a personalised diet suggestion at 8pm IST based on what you logged today.
        </p>
      </div>

      <ChannelCard
        icon={Bell} title="Web push"
        subtitle="Browser notifications"
        enabled={sub?.webPushEnabled ?? false}
        status={sub?.webPushEnabled ? "Active" : "Off"}
        tone={sub?.webPushEnabled ? "active" : "off"}
        saving={saving}
        onToggle={() => toggle("webPush")}
        detail={
          <>
            {!pushSupport.supported && <Note color="color-mix(in srgb, var(--m-burnt) 50%, var(--m-ink))">This browser doesn&apos;t support web push.</Note>}
            {pushSupport.supported && pushSupport.permission === "denied" && <Note color="var(--text-red)">Permission blocked. Allow in site settings.</Note>}
            {sub?.webPushEnabled && (
              <SmallButton onClick={handleSendTest} loading={testing} icon={Send}>Send test</SmallButton>
            )}
          </>
        }
      />

      <ChannelCard
        icon={MessageCircle} title="WhatsApp"
        subtitle="Daily nudge via Twilio Sandbox"
        enabled={sub?.whatsappEnabled ?? false}
        status={sub?.whatsappStatus === "active" ? "Connected" : sub?.whatsappStatus === "pending" ? "Waiting for your code" : sub?.whatsappEnabled ? "Awaiting phone" : "Off"}
        tone={sub?.whatsappStatus === "active" ? "active" : sub?.whatsappEnabled ? "pending" : "off"}
        saving={saving}
        onToggle={() => toggle("whatsapp")}
        detail={
          <WhatsAppDetail
            sub={sub} phoneInput={phoneInput} setPhoneInput={setPhoneInput}
            enrollLoading={enrollLoading} joinInstructions={joinInstructions}
            onEnroll={handleEnroll} onResendJoin={handleResendJoin}
            onTest={handleWhatsAppTest} testing={wTesting}
            onCopy={async (text) => {
              try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Copy failed"); }
            }}
          />
        }
      />

      <SwiggyCard status={swiggy} busy={swiggyBusy} onConnect={handleSwiggyConnect} onDisconnect={handleSwiggyDisconnect} />
    </div>
  );
}

// ── Subcomponents ──

/** `color` is a CSS colour VALUE — pass a `var(--m-*)` token or a color-mix(). */
function Note({ color, children }: { color: string; children: React.ReactNode }) {
  return <p style={{ fontSize: "11px", color }}>{children}</p>;
}

function SmallButton({ onClick, loading, icon: Icon, children }: { onClick: () => void; loading: boolean; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 mt-1 transition-colors"
      style={{ fontSize: "12px", fontWeight: 600, background: "var(--m-cream-2)", color: "var(--m-ink)", border: "1px solid var(--m-ink-faint)", borderRadius: "980px" }}>
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-3.5 h-3.5" />}
      {children}
    </button>
  );
}

function ChannelCard({ icon, title, subtitle, enabled, status, tone, saving, onToggle, detail }: {
  icon: React.ComponentType<{ className?: string }>; title: string; subtitle: string; enabled: boolean;
  status: string; tone: StatusTone; saving: boolean; onToggle: () => void; detail: React.ReactNode;
}) {
  /* w8b's row: the whole card carries a lime ring when the channel is on, the
     icon tile flips to tint-green, and the detail strip reveals. `.xrow`,
     `.xsw`, `.xicon` and `.xdet` live in design/meshi-app.css; the `.is-on`
     modifier is applied here rather than by a :has() selector, because React
     owns this state (see that file's header). */
  return (
    <div className={`card xrow${enabled ? " is-on" : ""}`} style={{ padding: 16 }}>
      <div className="flex items-start gap-3">
        <span className="xicon" style={{ borderRadius: 12, display: "inline-flex", flex: "none" }}>
          <IconBadge icon={icon} />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="t-h2" style={{ fontSize: 14 }}>{title}</h3>
            <StatusPill tone={tone}>{status}</StatusPill>
          </div>
          <p className="t-cap" style={{ marginTop: 2 }}>{subtitle}</p>
        </div>
        <button
          onClick={onToggle}
          disabled={saving}
          aria-label={`Toggle ${title}`}
          aria-pressed={enabled}
          className="xsw"
          style={{ border: "none", marginLeft: 12, opacity: saving ? 0.6 : 1 }}
        >
          <i />
        </button>
      </div>
      {/* w8b reveals the detail strip only when the channel is on — an
          enrolment field for a disabled channel is just noise. */}
      <div className="xdet" style={{ marginTop: 12 }}>{detail}</div>
    </div>
  );
}

function SwiggyCard({ status, busy, onConnect, onDisconnect }: { status: SwiggyStatus | null; busy: boolean; onConnect: () => void; onDisconnect: () => void }) {
  if (!status) return <div className="animate-pulse h-24 rounded-2xl" style={{ background: "var(--m-card)" }} />;
  const connected = status.connected;
  return (
    <div className="p-4" style={{ background: "var(--m-card)", border: "1px solid var(--m-ink-faint)", borderRadius: "16px" }}>
      <div className="flex items-start gap-3">
        <IconBadge icon={Utensils} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "var(--m-ink)" }}>Swiggy agent</h3>
            <StatusPill tone={connected ? "active" : "off"}>
              {connected ? "Connected" : "Not connected"}
            </StatusPill>
          </div>
          <p style={{ fontSize: "11px", color: "var(--m-ink-soft)", marginTop: "2px" }}>
            Order food, groceries, and book tables via chat.
          </p>
        </div>
      </div>
      <div className="mt-3">
        {connected ? (
          <SmallButton onClick={onDisconnect} loading={busy} icon={AlertCircle}>Disconnect</SmallButton>
        ) : (
          <button onClick={onConnect} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 transition-colors"
            style={{ fontSize: "12px", fontWeight: 600, background: "var(--m-forest)", color: "var(--m-on-deep)", borderRadius: "980px" }}>
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Connect Swiggy
          </button>
        )}
      </div>
    </div>
  );
}

function WhatsAppDetail({ sub, phoneInput, setPhoneInput, enrollLoading, joinInstructions, onEnroll, onResendJoin, onTest, testing, onCopy }: {
  sub: NotificationSubscription | null; phoneInput: string; setPhoneInput: (v: string) => void;
  enrollLoading: boolean; joinInstructions: JoinInstructions | null; onEnroll: () => void;
  onResendJoin: () => void; onTest: () => void; testing: boolean; onCopy: (text: string) => void;
}) {
  if (!sub?.whatsappEnabled) return null;
  if (!sub.phoneE164) {
    return (
      <div className="flex gap-2 mt-1">
        <input value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} placeholder="+91 98765 43210"
          className="px-3 py-1.5 flex-1 min-w-0" style={{ fontSize: "12px", background: "var(--m-cream-2)", border: "1px solid var(--m-ink-faint)", borderRadius: "8px", color: "var(--m-ink)" }} />
        <button onClick={onEnroll} disabled={enrollLoading || !phoneInput.trim()} className="px-3 py-1.5 shrink-0"
          style={{ fontSize: "12px", fontWeight: 600, background: "var(--m-forest)", color: "var(--m-on-deep)", borderRadius: "8px" }}>
          {enrollLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save"}
        </button>
      </div>
    );
  }
  if (sub.whatsappStatus === "pending") {
    return (
      <div className="flex flex-col gap-1.5 mt-1">
        <p style={{ fontSize: "11px", color: "var(--m-ink-soft)" }}>{joinInstructions ? <>On WhatsApp, message <strong>{joinInstructions.to}</strong>{joinInstructions.join ? ", in this order:" : ":"}</> : "Send your code on WhatsApp to finish."}</p>
        {joinInstructions ? (
          [joinInstructions.join, joinInstructions.code].filter((t) => t !== null).map((text) => (
          <div key={text} className="flex items-center gap-2">
            <code className="px-2 py-1 font-mono" style={{ fontSize: "12px", background: "var(--m-cream-2)", borderRadius: "6px", color: "var(--m-ink)" }}>{text}</code>
            <button onClick={() => onCopy(text)} aria-label={`Copy ${text}`} className="px-2 py-1" style={{ fontSize: "11px", background: "var(--m-cream-2)", border: "1px solid var(--m-ink-faint)", borderRadius: "999px", color: "var(--m-ink)" }}>
              <Copy className="w-3 h-3 inline" /> Copy
            </button>
          </div>
          ))
        ) : (
          <SmallButton onClick={onResendJoin} loading={false} icon={Info}>Show my code</SmallButton>
        )}
      </div>
    );
  }
  if (sub.whatsappStatus === "active") {
    return (
      <div className="mt-1">
        <p style={{ fontSize: "11px", color: "var(--m-ink-soft)" }}>Connected on <strong>{sub.phoneE164}</strong></p>
        <SmallButton onClick={onTest} loading={testing} icon={Send}>Send test</SmallButton>
      </div>
    );
  }
  return <Note color="var(--text-red)">Messages are stopped. Turn WhatsApp off and on to start again.</Note>;
}
