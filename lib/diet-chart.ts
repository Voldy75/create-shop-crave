/** Turning Bo's 7-day diet chart into the saved week plan. Shared by web and mobile. */

import { lookupIngredients } from "./ingredients-client";
import type { MealSlot, WeekPlan } from "./storage";
import type { Ingredient } from "./types";

export interface GeneratedSlot {
  mealType: "breakfast" | "lunch" | "dinner";
  dish: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface GeneratedDay {
  day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
  meals: GeneratedSlot[];
}

function toMealSlot(slot: GeneratedSlot, ingredients?: Ingredient[]): MealSlot {
  return {
    dish: slot.dish,
    recipe: {
      name: slot.dish,
      description: "",
      ingredients: ingredients ?? [],
      instructions: [],
      nutritionEstimate: {
        calories: `~${slot.calories} kcal`,
        protein: `${slot.protein}g`,
        carbs: `${slot.carbs}g`,
        fat: `${slot.fat}g`,
      },
    },
  };
}

export function buildPlan(
  days: GeneratedDay[],
  existing: WeekPlan,
  mode: "overwrite" | "merge",
  ingredientMap?: Map<string, Ingredient[]>,
): WeekPlan {
  const next: WeekPlan = mode === "merge" ? { ...existing } : {};
  for (const d of days) {
    const dayKey = d.day;
    const existingDay = mode === "merge" ? next[dayKey] ?? {} : {};
    const updatedDay: typeof existingDay = { ...existingDay };
    for (const m of d.meals) {
      if (mode === "merge" && updatedDay[m.mealType]) continue; // keep existing slot
      const ingredients = ingredientMap ? lookupIngredients(ingredientMap, m.dish) : undefined;
      updatedDay[m.mealType] = toMealSlot(m, ingredients);
    }
    if (Object.keys(updatedDay).length > 0) next[dayKey] = updatedDay;
  }
  return next;
}
