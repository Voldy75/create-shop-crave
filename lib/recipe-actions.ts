/** What the recipe and cook screens can do with a recipe. */

import { parseNumeric } from "./nutrition";
import { setPendingMealLog } from "./storage";
import type { RecipeData } from "./types";

/** Hand the recipe to the log screen, which takes it once and shows it for checking. */
export function logRecipe(recipe: RecipeData): void {
  const n = recipe.nutritionEstimate;
  setPendingMealLog({
    name: recipe.name,
    calories: parseNumeric(n?.calories),
    protein: parseNumeric(n?.protein),
    carbs: parseNumeric(n?.carbs),
    fat: parseNumeric(n?.fat),
    source: "search",
  });
}

/** A recipe as text to share. Recipes live on this device, so there is no link to send. */
export function recipeText(recipe: RecipeData): string {
  return [
    recipe.name,
    "",
    ...recipe.ingredients.map((i) => `- ${[i.quantity, i.item].filter(Boolean).join(" ")}`),
    "",
    ...recipe.instructions.map((s, i) => `${i + 1}. ${s}`),
  ].join("\n");
}
