"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { getSwiggyStatus } from "@/lib/swiggy-client";

/** In Bo mode: says so when the Swiggy login has run out or is about to. */
export function SwiggyNotice() {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSwiggyStatus().then((s) => {
      if (cancelled || !s?.configured) return;
      if (s.expired) setText("Your Swiggy login has run out, so Bo can’t order.");
      else if (s.expiringWithin24h) setText("Your Swiggy login runs out within a day.");
    }).catch(() => { /* Bo reports a dead login itself when asked to order */ });
    return () => { cancelled = true; };
  }, []);

  if (!text) return null;
  return (
    <div className="card tint-peach hstack" role="status" style={{ boxShadow: "none", padding: "10px 14px", gap: 10, marginBottom: 14 }}>
      <AlertTriangle width={18} height={18} style={{ color: "var(--text-burnt)", flex: "none" }} aria-hidden />
      <span className="t-cap grow" style={{ color: "var(--m-ink)" }}>{text}</span>
      <Link href="/m/settings/connections" className="t-cap" style={{ color: "var(--text-burnt)", fontWeight: 700, flex: "none" }}>Reconnect</Link>
    </div>
  );
}
