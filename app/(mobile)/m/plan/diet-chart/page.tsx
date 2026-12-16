"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, ChevronDown } from "lucide-react";
import { getMealLogs, getMealPlan, getNutritionGoals, saveMealPlan } from "@/lib/storage";
import { ReportAi } from "@/components/mobile/ReportAi";
import { askAiConsent } from "@/lib/ai-consent";
import { buildCoachPayload } from "@/lib/coach-client";
import { buildPlan, type GeneratedDay, type GeneratedSlot } from "@/lib/diet-chart";
import { fetchBatchIngredients } from "@/lib/ingredients-client";
import { GoalsSheet } from "@/components/mobile/GoalsSheet";
import { mascotComponentFor } from "@/lib/ingredient-mascot";
import { BoBowl } from "@/components/mascots";
import { useUser } from "@/app/context/UserContext";
import type { NutritionGoals } from "@/lib/types";

/**
 * Bo's diet chart — built to the Flow 6 artboard (3g).
 *
 * The artboard is one ROW PER DAY: weekday, the day's headline dish, a calorie
 * caption, and an ingredient mascot — where the previous screen stacked seven
 * cards each listing three meals. The row is the right density for scanning a
 * week, but the per-meal detail is real data, so a row expands rather than
 * discarding it.
 *
 * The header card states what the chart was actually built from (the user's
 * goal, calorie target and dietary preferences) instead of the artboard's fixed
 * "no peanuts, no shellfish".
 */

interface ChartResponse { summary: string; days: GeneratedDay[] }

/** The day's headline: dinner is the anchor meal, per the artboard. */
function headline(d: GeneratedDay): GeneratedSlot | undefined {
  return d.meals.find((m) => m.mealType === "dinner") ?? d.meals[0];
}

export default function DietChart() {
  const router = useRouter();
  const { dietaryPreferences, favoriteCuisines } = useUser();
  const [chart, setChart] = useState<ChartResponse | null>(null);
  const [goals, setGoals] = useState<NutritionGoals | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [applying, setApplying] = useState(false);
  const [noIngredients, setNoIngredients] = useState(false);
  const [replace, setReplace] = useState(false);
  const [hasPlan, setHasPlan] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const generate = async () => {
    const g = getNutritionGoals();
    setGoals(g);
    setHasPlan(Object.values(getMealPlan()).some((d) => Object.values(d).some(Boolean)));
    if (!g) { setError("Bo needs your daily goals first."); return; }
    if (!(await askAiConsent())) { setError("Bo’s diet chart is made by AI, so it needs your OK first."); return; }
    setLoading(true);
    setError(null);
    setApplied(false);
    try {
      const res = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "diet_chart", ...buildCoachPayload(getMealLogs(), g, dietaryPreferences, favoriteCuisines) }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error === "rate_limit_exceeded" ? "Daily AI limit reached." : res.status === 401 ? "Sign in to use the AI coach." : data.message || "Couldn't generate the chart.");
        return;
      }
      setChart(data as ChartResponse);
    } catch {
      setError("Network error — try again.");
    } finally {
      setLoading(false);
    }
  };

  /* Generate once on open. `generate` is intentionally not a dependency — it is
     recreated every render and would re-fire the AI call in a loop. */
  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const apply = async () => {
    if (!chart || applying) return;
    setApplying(true);
    // Ingredients make a planned meal shoppable. Without them the plan still works.
    const ingredients = await fetchBatchIngredients(
      chart.days.flatMap((d) => d.meals.map((m) => m.dish)),
      dietaryPreferences,
    ).then((r) => r.byDish, () => undefined);
    // Read the plan now, not before the wait, so an edit made meanwhile survives.
    saveMealPlan(buildPlan(chart.days, getMealPlan(), replace ? "overwrite" : "merge", ingredients));
    setNoIngredients(!ingredients);
    setApplying(false);
    setApplied(true);
  };

  return (
    <div className="vstack" style={{ minHeight: "100dvh", background: "var(--m-cream)", padding: "calc(env(safe-area-inset-top, 12px) + 8px) 20px 30px", gap: 12 }}>
      <div className="hstack">
        <button className="icon-btn" onClick={() => router.back()} aria-label="Back"><ArrowLeft width={20} height={20} /></button>
        <span className="t-h1 grow" style={{ textAlign: "center", marginRight: 42 }}>Bo&rsquo;s diet chart</span>
      </div>

      {loading && (
        <div className="vstack" style={{ alignItems: "center", gap: 12, paddingTop: "28vh" }}>
          <BoBowl width={64} height={64} style={{ animation: "mm-bob 2.4s ease-in-out infinite" }} />
          <span className="t-body-soft">Building your 7-day plan…</span>
        </div>
      )}

      {error && !loading && (
        <div className="vstack" style={{ alignItems: "center", gap: 14, paddingTop: "24vh", textAlign: "center" }}>
          <p className="t-body-soft" style={{ maxWidth: 280 }}>{error}</p>
          {goals
            ? <button className="pill-primary" style={{ width: "auto", padding: "0 22px" }} onClick={generate}>Try again</button>
            : <button className="pill-primary" style={{ width: "auto", padding: "0 22px" }} onClick={() => setGoalsOpen(true)}>Set goals</button>}
        </div>
      )}

      {chart && !loading && (
        <>
          {/* What the chart was actually built from */}
          <div className="card tint-lav hstack" style={{ boxShadow: "none", padding: "12px 16px", gap: 12 }}>
            <BoBowl width={38} height={38} style={{ flex: "none" }} />
            <div className="vstack grow" style={{ gap: 1, minWidth: 0 }}>
              <span className="t-h2" style={{ color: "var(--text-plum)" }}>
                Built for &ldquo;{goals?.goal ?? "maintain"}&rdquo;
                {goals?.dailyCalories ? ` · ${goals.dailyCalories.toLocaleString()} kcal` : ""}
              </span>
              <span className="t-cap">
                {dietaryPreferences.length > 0 ? dietaryPreferences.join(", ") : "No dietary restrictions set"}
              </span>
            </div>
          </div>

          {chart.summary && <p className="t-body-soft">{chart.summary}</p>}

          {chart.days.map((d, i) => {
            const head = headline(d);
            const total = d.meals.reduce((s, m) => s + m.calories, 0);
            const protein = Math.round(d.meals.reduce((s, m) => s + m.protein, 0));
            const Mascot = mascotComponentFor(head?.dish ?? d.day);
            const isOpen = open === d.day;
            return (
              <div key={d.day} className="vstack" style={{ gap: 6 }}>
                <button
                  onClick={() => setOpen(isOpen ? null : d.day)}
                  aria-expanded={isOpen}
                  className={`row ${i === 0 ? "tint-green" : ""}`}
                  style={{ width: "100%", textAlign: "left", border: "none", ...(i === 0 ? { boxShadow: "none" } : {}) }}
                >
                  <span className="t-micro" style={{ width: 34, flex: "none", color: i === 0 ? "var(--figure-accent)" : undefined }}>
                    {d.day.slice(0, 3)}
                  </span>
                  <div className="vstack grow" style={{ gap: 1, minWidth: 0 }}>
                    <span className="t-h2" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {head?.dish ?? "—"}
                    </span>
                    <span className="t-cap">{total.toLocaleString()} kcal · {protein}g protein</span>
                  </div>
                  <ChevronDown
                    width={16}
                    height={16}
                    style={{ flex: "none", color: "var(--m-ink-soft)", transform: isOpen ? "rotate(180deg)" : undefined, transition: "transform .15s ease" }}
                  />
                  <Mascot width={28} height={28} style={{ flex: "none" }} />
                </button>

                {/* The per-meal detail the row summarises */}
                {isOpen && (
                  <div className="vstack" style={{ gap: 4, padding: "0 16px 4px" }}>
                    {d.meals.map((m) => (
                      <div key={m.mealType} className="hstack" style={{ gap: 10 }}>
                        <span className="t-cap" style={{ width: 64, flex: "none", textTransform: "capitalize" }}>{m.mealType}</span>
                        <span className="t-body grow" style={{ minWidth: 0 }}>{m.dish}</span>
                        <span className="t-cap" style={{ flex: "none" }}>{m.calories}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <ReportAi
            source="diet_chart"
            content={chart.days.map((d) => `${d.day}: ${d.meals.map((m) => m.dish).join(", ")}`).join("\n")}
          />

          <div className="grow" />
          {hasPlan && !applied && (
            <div className="vstack" style={{ gap: 8 }}>
              <span className="t-cap">You already have meals planned.</span>
              <div className="hstack" style={{ gap: 8 }}>
                <button className={`chip ${replace ? "" : "chip-active"}`} aria-pressed={!replace} onClick={() => setReplace(false)}>Keep mine, fill gaps</button>
                <button className={`chip ${replace ? "chip-active" : ""}`} aria-pressed={replace} onClick={() => setReplace(true)}>Replace the week</button>
              </div>
            </div>
          )}
          {applied && (
            <span className="t-cap" role="status" style={{ color: "var(--figure-accent)", fontWeight: 700 }}>
              Added to your week.{noIngredients ? " Ingredients couldn’t be fetched, so only the dishes were saved." : ""}
            </span>
          )}
          <div className="hstack" style={{ gap: 10 }}>
            <button className="pill-secondary grow" onClick={generate} disabled={applying}>Regenerate</button>
            {applied
              ? <button className="pill-primary grow" onClick={() => router.push("/m/plan/week")}><Check width={16} height={16} aria-hidden /> See week</button>
              : <button className="pill-primary grow" onClick={apply} disabled={applying}>{applying ? "Adding…" : "Add to plan"}</button>}
          </div>
        </>
      )}

      {goalsOpen && <GoalsSheet onClose={() => setGoalsOpen(false)} onSaved={() => void generate()} />}
    </div>
  );
}
