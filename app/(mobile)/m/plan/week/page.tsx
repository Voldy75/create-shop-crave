"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, Sparkles } from "lucide-react";
import { getMealLogs, getMealPlan, getNutritionGoals, saveMealPlan, type MealSlot, type WeekPlan } from "@/lib/storage";
import { MEAL_TYPES, PLAN_DAYS, todayPlanDay } from "@/lib/meal-slots";
import { MealSlotSheet } from "@/components/mobile/MealSlotSheet";
import { dayTotals, lastNDates, localDateKey, parseNumeric } from "@/lib/nutrition";
import { mascotComponentFor } from "@/lib/ingredient-mascot";
import type { MealLog, MealType, NutritionGoals } from "@/lib/types";

/**
 * Week view — built to the Flow 6 artboard (1k).
 *
 * The artboard's bar chart is chunky and colour-coded by outcome: lime on
 * target, orange over, forest for today, faint for a day with nothing logged.
 * That replaces the thin uniform lime bars, which said nothing about how the
 * day actually went.
 *
 * Below the chart the artboard previews Bo's diet chart. We show the saved plan
 * itself, one day at a time, and every meal on it can be edited.
 */

const DEFAULT_GOALS: NutritionGoals = { dailyCalories: 2000, protein: 150, carbs: 225, fat: 56, goal: "maintain" };
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export default function WeeklyPlan() {
  const router = useRouter();
  const [logs, setLogs] = useState<MealLog[]>([]);
  const [goals, setGoals] = useState<NutritionGoals>(DEFAULT_GOALS);
  const [plan, setPlan] = useState<WeekPlan>({});
  const [hydrated, setHydrated] = useState(false);
  const [day, setDay] = useState(todayPlanDay);
  const [editing, setEditing] = useState<MealType | null>(null);

  useEffect(() => {
    setLogs(getMealLogs());
    setGoals(getNutritionGoals() ?? DEFAULT_GOALS);
    setPlan(getMealPlan());
    setHydrated(true);
  }, []);

  const week = useMemo(() => lastNDates(7), []);
  const today = useMemo(() => localDateKey(), []);
  const perDay = useMemo(() => week.map((d) => ({ date: d, cal: dayTotals(logs, d).calories })), [week, logs]);

  const logged = perDay.filter((d) => d.cal > 0);
  const avg = logged.length ? Math.round(logged.reduce((s, d) => s + d.cal, 0) / logged.length) : 0;
  const onTrack = avg > 0 && avg <= goals.dailyCalories;
  /* Scale so a day that exactly hits the goal fills the chart — bar height then
     reads as "how close to target", and a bar that overshoots visibly breaks
     the line. Scaling to the tallest bar instead would make any week look the
     same shape regardless of the goal. */
  const maxBar = Math.max(goals.dailyCalories, ...perDay.map((d) => d.cal), 1);

  const hasPlan = PLAN_DAYS.some((d) => MEAL_TYPES.some((m) => plan[d]?.[m]));
  const onPlan = (m: MealType) => Math.round(parseNumeric(plan[day]?.[m]?.recipe?.nutritionEstimate?.calories));

  const saveSlot = (meal: MealType, slot: MealSlot | undefined) => {
    // Re-read: another screen may have saved since this one opened.
    const current = getMealPlan();
    const next = { ...current, [day]: { ...current[day], [meal]: slot } };
    saveMealPlan(next);
    setPlan(next);
    setEditing(null);
  };

  if (!hydrated) return <div style={{ minHeight: "100dvh", background: "var(--m-cream)" }} />;

  return (
    <div className="vstack" style={{ minHeight: "100dvh", background: "var(--m-cream)", padding: "calc(env(safe-area-inset-top, 12px) + 8px) 20px 30px", gap: 14 }}>
      <div className="hstack">
        <button className="icon-btn" onClick={() => router.back()} aria-label="Back"><ArrowLeft width={20} height={20} /></button>
        <span className="t-h1 grow" style={{ textAlign: "center", marginRight: 42 }}>This week</span>
      </div>

      {/* Calories per day */}
      <div className="card" style={{ padding: "18px 16px 12px" }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", height: 130, padding: "0 4px" }}>
          {perDay.map((d) => {
            const isToday = d.date === today;
            const over = d.cal > goals.dailyCalories;
            const empty = d.cal === 0;
            const h = empty ? 30 : Math.max(30, (d.cal / maxBar) * 130);
            return (
              <div key={d.date} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <i
                  title={`${d.cal.toLocaleString()} kcal`}
                  style={{
                    width: 26,
                    height: h,
                    borderRadius: 9,
                    background: empty
                      ? "var(--m-ink-faint)"
                      : over
                        ? "var(--m-orange)"
                        : isToday
                          ? "var(--m-forest)"
                          : "var(--m-lime)",
                  }}
                />
                <span className="t-micro" style={{ color: isToday ? "var(--figure-accent)" : undefined }}>
                  {DOW[new Date(d.date + "T00:00:00").getDay()]}
                </span>
              </div>
            );
          })}
        </div>
        <div className="hstack" style={{ justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 10, padding: "0 4px" }}>
          {/* The second line names how many days the average covers —
              averaging 3 logged days across a 7-day chart is otherwise a
              quietly misleading number. */}
          <div className="vstack" style={{ gap: 1, minWidth: 0 }}>
            <span className="t-cap">
              {avg > 0 ? `Avg ${avg.toLocaleString()} kcal · goal ${goals.dailyCalories.toLocaleString()}` : "Nothing logged this week"}
            </span>
            {avg > 0 && (
              <span className="t-cap">{logged.length} of 7 days logged</span>
            )}
          </div>
          {avg > 0 && (
            <span
              className="chip-tag chip"
              style={onTrack ? { flex: "none" } : { flex: "none", background: "var(--m-tint-peach)", color: "var(--text-burnt)" }}
            >
              {onTrack ? "On track" : "Over"}
            </span>
          )}
        </div>
      </div>

      {/* The plan itself: every meal can be added, changed or cleared. */}
      <span className="t-h1">Your plan</span>
      <div className="hstack" style={{ gap: 5 }}>
        {PLAN_DAYS.map((d) => (
          <button key={d} className={`chip ${day === d ? "chip-active" : ""}`} style={{ flex: 1, minWidth: 0, padding: 0, justifyContent: "center", fontSize: 13 }} aria-pressed={day === d} aria-label={d} onClick={() => setDay(d)}>{d.slice(0, 3)}</button>
        ))}
      </div>
      {MEAL_TYPES.map((m) => {
        const slot = plan[day]?.[m];
        const Mascot = slot ? mascotComponentFor(slot.dish) : null;
        const kcal = onPlan(m);
        return (
          <button
            key={m}
            className="row"
            onClick={() => setEditing(m)}
            aria-label={slot ? `${day} ${m}: ${slot.dish}. Change` : `Add ${day} ${m}`}
            style={{ width: "100%", textAlign: "left", border: "none", minHeight: 60, ...(slot ? {} : { background: "transparent", boxShadow: "inset 0 0 0 1.5px var(--m-ink-faint)" }) }}
          >
            <span className="t-micro" style={{ width: 70, flex: "none" }}>{m}</span>
            {slot ? (
              <div className="vstack grow" style={{ gap: 1, minWidth: 0 }}>
                <span className="t-h2 clip">{slot.dish}</span>
                {kcal > 0 && <span className="t-cap">~{kcal.toLocaleString()} kcal</span>}
              </div>
            ) : (
              <span className="t-body-soft grow">Nothing planned</span>
            )}
            {Mascot ? <Mascot width={30} height={30} style={{ flex: "none" }} aria-hidden /> : <Plus width={18} height={18} style={{ color: "var(--figure-accent)", flex: "none" }} aria-hidden />}
          </button>
        );
      })}

      <button className={hasPlan ? "pill-secondary" : "pill-primary"} style={{ width: "100%", flex: "none" }} onClick={() => router.push("/m/plan/diet-chart")}>
        <Sparkles width={16} height={16} aria-hidden /> {hasPlan ? "Make a new diet chart" : "Let Bo plan the week"}
      </button>

      {editing && <MealSlotSheet day={day} meal={editing} slot={plan[day]?.[editing]} onSave={(s) => saveSlot(editing, s)} onClose={() => setEditing(null)} />}
    </div>
  );
}
