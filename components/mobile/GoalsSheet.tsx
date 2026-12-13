"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Sheet } from "./Sheet";
import { computeMacros, defaultGoalsFromProfile } from "@/lib/nutrition";
import { getNutritionGoals } from "@/lib/storage";
import { setGoals } from "@/lib/tracker";
import type { ActivityLevel, NutritionGoals, NutritionProfile, WeightGoal } from "@/lib/types";

const ACTIVITY: { value: ActivityLevel; label: string; sub: string }[] = [
  { value: "sedentary", label: "Sedentary", sub: "Little to no exercise" },
  { value: "light", label: "Light", sub: "1–3 days a week" },
  { value: "moderate", label: "Moderate", sub: "3–5 days a week" },
  { value: "active", label: "Active", sub: "6–7 days a week" },
  { value: "very_active", label: "Very active", sub: "Twice daily or hard labour" },
];
const GOALS: { value: WeightGoal; label: string }[] = [
  { value: "lose", label: "Lose" },
  { value: "maintain", label: "Maintain" },
  { value: "gain", label: "Gain" },
];
const BODY = [
  { key: "age", label: "Age", unit: "years", min: 13, max: 100 },
  { key: "heightCm", label: "Height", unit: "cm", min: 120, max: 230 },
  { key: "weightKg", label: "Weight", unit: "kg", min: 30, max: 250 },
] as const;

/** Daily calorie and macro targets: worked out from the body profile, or typed in. */
export function GoalsSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (g: NutritionGoals) => void }) {
  const [initial] = useState(getNutritionGoals);
  const [profile, setProfile] = useState<NutritionProfile>(
    initial?.profile ?? { sex: "male", age: 30, heightCm: 175, weightKg: 70, activity: "moderate", goal: initial?.goal ?? "maintain" },
  );
  // A stored target the profile does not explain was typed in (or came from
  // onboarding). Start in manual so opening and saving cannot change it.
  const [manual, setManual] = useState(
    () => initial !== null && defaultGoalsFromProfile(initial.profile ?? {})?.dailyCalories !== initial.dailyCalories,
  );
  const [typed, setTyped] = useState(String(initial?.dailyCalories ?? 2000));

  const bodyOk = BODY.every((f) => { const v = profile[f.key] ?? 0; return v >= f.min && v <= f.max; });
  const computed = bodyOk ? defaultGoalsFromProfile(profile)?.dailyCalories ?? null : null;
  const typedKcal = Number(typed);
  const kcal = manual ? (typedKcal >= 800 && typedKcal <= 6000 ? Math.round(typedKcal) : null) : computed;
  // Keep macros set elsewhere when the calories have not moved.
  const macros = kcal === null ? null : kcal === initial?.dailyCalories ? { protein: initial.protein, carbs: initial.carbs, fat: initial.fat } : computeMacros(kcal);

  const save = () => {
    if (kcal === null || !macros) return;
    const next: NutritionGoals = {
      dailyCalories: kcal,
      ...macros,
      goal: profile.goal ?? "maintain",
      // Manual without a real profile: do not store our placeholder body as theirs.
      profile: manual ? initial?.profile && { ...initial.profile, goal: profile.goal } : profile,
    };
    setGoals(next);
    onSaved(next);
    onClose();
  };

  return (
    <Sheet title="Daily goals" sub="What your day is measured against" onClose={onClose}>
      <div className="vstack" style={{ gap: 8 }}>
        <span className="t-micro">Goal</span>
        <div className="hstack" style={{ gap: 8 }}>
          {GOALS.map((g) => (
            <button key={g.value} className={`chip ${profile.goal === g.value ? "chip-active" : ""}`} aria-pressed={profile.goal === g.value} onClick={() => setProfile({ ...profile, goal: g.value })}>{g.label}</button>
          ))}
        </div>
      </div>

      <div className="hstack" style={{ gap: 8 }}>
        <button className={`chip ${manual ? "" : "chip-active"}`} aria-pressed={!manual} onClick={() => setManual(false)}>Work it out</button>
        <button className={`chip ${manual ? "chip-active" : ""}`} aria-pressed={manual} onClick={() => setManual(true)}>Type it in</button>
      </div>

      {manual ? (
        <label className="vstack" style={{ gap: 6 }}>
          <span className="t-micro">Calories a day</span>
          <input className="pf-in" style={{ flex: "none", height: 48, fontSize: 16 }} inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))} />
        </label>
      ) : (
        <>
          <div className="hstack" style={{ gap: 8 }}>
            {(["male", "female"] as const).map((s) => (
              <button key={s} className={`chip ${profile.sex === s ? "chip-active" : ""}`} style={{ textTransform: "capitalize" }} aria-pressed={profile.sex === s} onClick={() => setProfile({ ...profile, sex: s })}>{s}</button>
            ))}
          </div>
          <div className="hstack" style={{ gap: 8 }}>
            {BODY.map((f) => (
              <label key={f.key} className="vstack grow" style={{ gap: 6, minWidth: 0 }}>
                <span className="t-micro">{f.label} ({f.unit})</span>
                <input
                  className="pf-in"
                  style={{ flex: "none", width: "100%", height: 48, fontSize: 16 }}
                  inputMode="numeric"
                  value={profile[f.key] || ""}
                  onChange={(e) => setProfile({ ...profile, [f.key]: Number(e.target.value.replace(/\D/g, "")) })}
                />
              </label>
            ))}
          </div>
          <div className="vstack" style={{ gap: 8 }}>
            <span className="t-micro">Activity</span>
            {ACTIVITY.map((a) => {
              const on = profile.activity === a.value;
              return (
                <button key={a.value} className={`row pf-goal ${on ? "is-on" : ""}`} style={{ padding: "10px 14px" }} aria-pressed={on} onClick={() => setProfile({ ...profile, activity: a.value })}>
                  <div className="vstack grow" style={{ gap: 0 }}>
                    <span className="t-h3">{a.label}</span>
                    <span className="t-cap">{a.sub}</span>
                  </div>
                  {on && <Check width={18} height={18} style={{ color: "var(--figure-accent)" }} aria-hidden />}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="card tint-green vstack" style={{ boxShadow: "none", padding: "12px 16px", gap: 2, flex: "none" }} role="status">
        {kcal !== null && macros ? (
          <>
            <span className="t-h1">{kcal.toLocaleString()} kcal a day</span>
            <span className="t-cap">Protein {macros.protein}g · Carbs {macros.carbs}g · Fat {macros.fat}g</span>
          </>
        ) : (
          <span className="t-cap">{manual ? "Enter a number between 800 and 6,000." : "Check your age, height and weight."}</span>
        )}
      </div>
      <button className="pill-primary" style={{ width: "100%", flex: "none", opacity: kcal === null ? 0.5 : 1 }} disabled={kcal === null} onClick={save}>Save goals</button>
    </Sheet>
  );
}
