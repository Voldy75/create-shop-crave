/** Days and meals of the saved week plan, and which ones "now" falls in. */

import type { MealType } from "./types";

export const PLAN_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

export function todayPlanDay(): string {
  return PLAN_DAYS[(new Date().getDay() + 6) % 7]; // Mon=0 ... Sun=6
}

export function defaultMealType(): MealType {
  const h = new Date().getHours();
  if (h < 10) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 21) return "dinner";
  return "snack";
}
