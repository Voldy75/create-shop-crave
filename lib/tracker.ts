/**
 * Tracker writes for the mobile screens: this device first, then the account.
 * The account half does nothing when signed out, and a failure there never
 * blocks the screen. (Web's TrackerView does the same two steps inline.)
 */

import { deleteMealLogRemote, pushMealLog, pushNutritionGoals } from "./meal-sync";
import { deleteMealLog, getMealLogs, saveMealLog, saveNutritionGoals, updateMealLog } from "./storage";
import type { MealLog, NutritionGoals } from "./types";

const failed = (e: unknown) => console.error("Tracker sync failed:", e);

export function logMeal(log: Omit<MealLog, "id" | "loggedAt">): MealLog {
  const saved = saveMealLog(log);
  pushMealLog(saved).catch(failed);
  return saved;
}

export function editMeal(id: string, patch: Partial<MealLog>): void {
  updateMealLog(id, patch);
  const updated = getMealLogs().find((l) => l.id === id);
  if (updated) pushMealLog(updated).catch(failed);
}

export function removeMeal(id: string): void {
  deleteMealLog(id);
  deleteMealLogRemote(id).catch(failed);
}

export function setGoals(goals: NutritionGoals): void {
  saveNutritionGoals(goals);
  pushNutritionGoals(goals).catch(failed);
}
