"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { STORE_LABELS, clearGroceryRuns, listGroceryRuns, runDayLabel, type GroceryRun } from "@/lib/grocery-history";
import { setBuyList } from "@/lib/mobile-handoff";

/** Lists sent to a store in the last 7 days. Never "bought": the store does not tell us. */
export function RecentRuns({ max }: { max?: number }) {
  const router = useRouter();
  const [runs, setRuns] = useState<GroceryRun[]>([]);

  useEffect(() => {
    // localStorage read after mount: it cannot run on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRuns(listGroceryRuns());
  }, []);

  if (runs.length === 0) return null;

  return (
    <div className="vstack" style={{ gap: 10, textAlign: "left" }}>
      <div className="hstack" style={{ justifyContent: "space-between" }}>
        <span className="t-h1">Recently sent</span>
        <button className="t-cap" style={{ background: "none", border: "none", padding: "8px 0", color: "var(--figure-accent)", fontWeight: 700 }} onClick={() => { clearGroceryRuns(); setRuns([]); }}>
          Clear
        </button>
      </div>
      {runs.slice(0, max).map((r) => (
        <button
          key={r.id}
          className="row"
          style={{ width: "100%", border: "none", textAlign: "left" }}
          onClick={() => { setBuyList({ recipeName: r.recipeName ?? "", items: r.items }); router.push("/m/buy/platform"); }}
        >
          <div className="vstack grow" style={{ gap: 1, minWidth: 0 }}>
            <span className="t-h2 clip">{r.recipeName || "Shopping list"}</span>
            <span className="t-cap">{runDayLabel(r.at)} · {r.items.length} item{r.items.length === 1 ? "" : "s"} · sent to {STORE_LABELS[r.store]}</span>
          </div>
          <ChevronRight width={18} height={18} style={{ color: "var(--m-ink-soft)", flex: "none" }} aria-hidden />
        </button>
      ))}
      <span className="t-cap">Kept 7 days on this device. meshi isn&rsquo;t told what you actually bought.</span>
    </div>
  );
}
