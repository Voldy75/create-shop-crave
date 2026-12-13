"use client";

import { useState } from "react";
import { Sheet } from "./Sheet";
import { getMealPlan, saveMealPlan } from "@/lib/storage";
import { MEAL_TYPES, PLAN_DAYS, defaultMealType, todayPlanDay } from "@/lib/meal-slots";
import type { RecipeData } from "@/lib/types";

export function AddToPlanSheet({ recipe, onClose, onAdded }: { recipe: RecipeData; onClose: () => void; onAdded: (message: string) => void }) {
  const [day, setDay] = useState(todayPlanDay);
  const [meal, setMeal] = useState(defaultMealType);
  const [plan] = useState(getMealPlan);
  const existing = plan[day]?.[meal];

  const add = () => {
    saveMealPlan({ ...plan, [day]: { ...plan[day], [meal]: { dish: recipe.name, recipe } } });
    onAdded(`Added to ${day} ${meal}.`);
    onClose();
  };

  return (
    <Sheet title="Add to plan" sub={recipe.name} onClose={onClose}>
      <div className="vstack" style={{ gap: 8 }}>
        <span className="t-micro">Day</span>
        <div className="hstack" style={{ gap: 8, flexWrap: "wrap" }}>
          {PLAN_DAYS.map((d) => (
            <button key={d} className={`chip ${day === d ? "chip-active" : ""}`} aria-pressed={day === d} aria-label={d} onClick={() => setDay(d)}>{d.slice(0, 3)}</button>
          ))}
        </div>
      </div>
      <div className="vstack" style={{ gap: 8 }}>
        <span className="t-micro">Meal</span>
        <div className="hstack" style={{ gap: 8, flexWrap: "wrap" }}>
          {MEAL_TYPES.map((m) => (
            <button key={m} className={`chip ${meal === m ? "chip-active" : ""}`} style={{ textTransform: "capitalize" }} aria-pressed={meal === m} onClick={() => setMeal(m)}>{m}</button>
          ))}
        </div>
      </div>
      {existing && <span className="t-cap" role="status" style={{ color: "var(--text-burnt)" }}>This replaces {existing.dish}.</span>}
      <button className="pill-primary" style={{ width: "100%", flex: "none" }} onClick={add}>{existing ? "Replace" : "Add to plan"}</button>
    </Sheet>
  );
}
