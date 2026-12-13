"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Sheet } from "./Sheet";
import { MONTH_NAMES, localDateKey, logsByDay, monthGrid } from "@/lib/nutrition";
import type { MealLog } from "@/lib/types";

/** Month history. Tapping a day opens it on the Plan tab. */
export function MonthSheet({ logs, goal, selected, onSelect, onClose }: {
  logs: MealLog[];
  goal: number;
  selected: string;
  onSelect: (date: string) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState(() => new Date(selected + "T00:00:00"));
  const year = view.getFullYear(), month = view.getMonth();
  const today = localDateKey();
  const cells = monthGrid(year, month);
  const byDay = useMemo(() => logsByDay(logs, [...new Set(logs.map((l) => l.date))]), [logs]);
  const logged = cells.filter((c) => c.inMonth && (byDay[c.date]?.calories ?? 0) > 0).length;
  const step = (by: number) => setView(new Date(year, month + by, 1));
  const isThisMonth = today.startsWith(`${year}-${String(month + 1).padStart(2, "0")}`);

  return (
    <Sheet title={`${MONTH_NAMES[month]} ${year}`} sub={logged ? `${logged} day${logged === 1 ? "" : "s"} logged` : "Nothing logged this month"} onClose={onClose}>
      <div className="hstack" style={{ justifyContent: "space-between" }}>
        <button className="icon-btn" onClick={() => step(-1)} aria-label="Previous month"><ChevronLeft width={20} height={20} /></button>
        <button className="icon-btn" onClick={() => step(1)} disabled={isThisMonth} style={{ opacity: isThisMonth ? 0.35 : 1 }} aria-label="Next month"><ChevronRight width={20} height={20} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 5 }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="t-micro" style={{ textAlign: "center" }} aria-hidden>{d}</span>)}
        {cells.map((c) => {
          const kcal = Math.round(byDay[c.date]?.calories ?? 0);
          const future = c.date > today;
          return (
            <button
              key={c.date}
              disabled={future}
              onClick={() => { onSelect(c.date); onClose(); }}
              aria-label={`${new Date(c.date + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long" })}${kcal ? `, ${kcal} kcal` : ", nothing logged"}`}
              aria-pressed={c.date === selected}
              className={kcal === 0 ? undefined : kcal > goal ? "tint-peach" : "tint-green"}
              style={{
                height: 46, border: "none", borderRadius: 12, padding: 0, background: kcal ? undefined : "transparent",
                boxShadow: c.date === selected ? "inset 0 0 0 2px var(--m-ink)" : c.isToday ? "inset 0 0 0 1.5px var(--m-ink-soft)" : "none",
                opacity: future || !c.inMonth ? 0.4 : 1, color: "var(--m-ink)", font: "700 14px var(--m-font-display)",
              }}
            >
              {Number(c.date.slice(-2))}
            </button>
          );
        })}
      </div>
      <div className="hstack" style={{ gap: 14 }}>
        <Key tint="tint-green" label="Within goal" />
        <Key tint="tint-peach" label="Over goal" />
      </div>
    </Sheet>
  );
}

function Key({ tint, label }: { tint: string; label: string }) {
  return (
    <span className="hstack" style={{ gap: 6 }}>
      <i className={tint} style={{ width: 14, height: 14, borderRadius: 4 }} aria-hidden />
      <span className="t-cap">{label}</span>
    </span>
  );
}
