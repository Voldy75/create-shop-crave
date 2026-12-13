"use client";

import { useState } from "react";
import { Sheet } from "./Sheet";
import { MEAL_TYPES } from "@/lib/meal-slots";
import { editMeal } from "@/lib/tracker";
import type { MealLog } from "@/lib/types";

const NUMBERS = [
  ["calories", "Calories"],
  ["protein", "Protein (g)"],
  ["carbs", "Carbs (g)"],
  ["fat", "Fat (g)"],
] as const;

/** Correct a meal that is already logged. */
export function MealEditSheet({ log, onClose, onSaved }: { log: MealLog; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(log.name);
  const [mealType, setMealType] = useState(log.mealType);
  const [values, setValues] = useState(() => Object.fromEntries(NUMBERS.map(([k]) => [k, String(Math.round(log[k]))])) as Record<(typeof NUMBERS)[number][0], string>);
  const ok = name.trim().length > 0 && Number(values.calories) > 0;

  const save = () => {
    if (!ok) return;
    editMeal(log.id, {
      name: name.trim(),
      mealType,
      calories: Number(values.calories),
      protein: Number(values.protein),
      carbs: Number(values.carbs),
      fat: Number(values.fat),
    });
    onSaved();
    onClose();
  };

  return (
    <Sheet title="Edit meal" onClose={onClose}>
      <label className="vstack" style={{ gap: 6 }}>
        <span className="t-micro">What you ate</span>
        <input className="pf-in" style={{ flex: "none", height: 48, fontSize: 16 }} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="hstack" style={{ gap: 8, flexWrap: "wrap" }}>
        {MEAL_TYPES.map((m) => (
          <button key={m} className={`chip ${mealType === m ? "chip-active" : ""}`} style={{ textTransform: "capitalize" }} aria-pressed={mealType === m} onClick={() => setMealType(m)}>{m}</button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {NUMBERS.map(([k, label]) => (
          <label key={k} className="vstack" style={{ gap: 6, minWidth: 0 }}>
            <span className="t-micro">{label}</span>
            <input
              className="pf-in"
              style={{ flex: "none", width: "100%", height: 48, fontSize: 16 }}
              inputMode="numeric"
              value={values[k]}
              onChange={(e) => setValues({ ...values, [k]: e.target.value.replace(/\D/g, "") })}
            />
          </label>
        ))}
      </div>
      <button className="pill-primary" style={{ width: "100%", flex: "none", opacity: ok ? 1 : 0.5 }} disabled={!ok} onClick={save}>Save</button>
    </Sheet>
  );
}
