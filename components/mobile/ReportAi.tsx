"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { Sheet } from "@/components/mobile/Sheet";
import { MAX_NOTE, REPORT_REASONS, type ReportSource } from "@/lib/ai-report";

/** "Report" under an AI answer. Google Play requires it to work without leaving the app. */
export function ReportAi({ source, content }: { source: ReportSource; content: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) return <span className="t-cap" role="status">Reported. Thank you.</span>;
  return (
    <>
      <button
        type="button"
        className="t-cap hstack"
        style={{ gap: 6, background: "none", border: "none", padding: "6px 0", color: "var(--m-ink-soft)", fontWeight: 700 }}
        onClick={() => setOpen(true)}
      >
        <Flag width={14} height={14} aria-hidden /> Report
      </button>
      {open && <ReportSheet source={source} content={content} onClose={() => setOpen(false)} onSent={() => { setOpen(false); setSent(true); }} />}
    </>
  );
}

function ReportSheet({ source, content, onClose, onSent }: { source: ReportSource; content: string; onClose: () => void; onSent: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source, reason, note, content }),
      });
      if (res.ok) return onSent();
      setError(
        res.status === 401 ? "Sign in to send a report."
          : res.status === 429 ? "That’s the most reports we take in a day. Please try again tomorrow."
            : "Couldn’t send the report. Please try again.",
      );
    } catch {
      setError("Couldn’t send the report. Check your connection and try again.");
    }
    setBusy(false);
  };

  return (
    <Sheet title="Report this answer" sub="We get this answer and your note, so we can fix it" onClose={onClose}>
      <div className="hstack" role="group" aria-label="What’s wrong?" style={{ gap: 8, flexWrap: "wrap" }}>
        {REPORT_REASONS.map((r) => (
          <button key={r.id} type="button" className={`chip ${reason === r.id ? "chip-active" : ""}`} aria-pressed={reason === r.id} onClick={() => setReason(r.id)}>
            {r.label}
          </button>
        ))}
      </div>
      <input
        className="input"
        style={{ width: "100%" }}
        aria-label="Anything to add?"
        placeholder="Anything to add? (optional)"
        maxLength={MAX_NOTE}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {error && <span className="t-cap" role="alert" style={{ color: "var(--text-red)" }}>{error}</span>}
      <button type="button" className="pill-primary" style={{ width: "100%", opacity: !reason || busy ? 0.5 : 1 }} disabled={!reason || busy} onClick={submit}>
        {busy ? "Sending…" : "Send report"}
      </button>
    </Sheet>
  );
}
