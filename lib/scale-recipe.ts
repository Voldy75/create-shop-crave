/**
 * Scaling a recipe to a different number of servings. Shared by web cook mode
 * and the mobile recipe screens. Quantity, row price and total must move
 * together, or the screen contradicts itself.
 */

import type { RecipeData } from "./types";

/** Recipes that do not say how many they serve are treated as serving two. */
export function servingsOf(recipe: RecipeData | null | undefined): number {
  return recipe?.servings && recipe.servings > 0 ? recipe.servings : 2;
}

const VULGAR: Record<string, number> = { "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75 };

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/**
 * Scale a free-text quantity. Only a leading number (incl. "1 1/2", "½", "0.5")
 * is touched; anything without one — "a pinch", "to taste" — is returned as-is.
 */
export function scaleQuantity(q: string | undefined, factor: number): string | undefined {
  if (!q || factor === 1) return q;
  const trimmed = q.trim();

  const vulgarMatch = trimmed.match(/^([½⅓⅔¼¾])\s*(.*)$/);
  if (vulgarMatch) return `${fmt(VULGAR[vulgarMatch[1]] * factor)} ${vulgarMatch[2]}`.trim();

  const mixed = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)\s*(.*)$/);
  if (mixed) {
    const value = (Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])) * factor;
    return `${fmt(value)} ${mixed[4]}`.trim();
  }

  const frac = trimmed.match(/^(\d+)\/(\d+)\s*(.*)$/);
  if (frac) return `${fmt((Number(frac[1]) / Number(frac[2])) * factor)} ${frac[3]}`.trim();

  const plain = trimmed.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (plain) return `${fmt(Number(plain[1]) * factor)} ${plain[2]}`.trim();

  return q;
}

/** "₹180" → "₹360": scales the number wherever it is, keeping the currency. */
export function scalePrice(price: string, factor: number): string {
  if (factor === 1) return price;
  return price.replace(/\d+(?:\.\d+)?/, (n) => String(Math.round(parseFloat(n) * factor)));
}

/** The recipe as if it had been written for `servings` people. */
export function scaleRecipe(recipe: RecipeData, servings: number): RecipeData {
  const factor = servings / servingsOf(recipe);
  return {
    ...recipe,
    servings,
    ingredients: recipe.ingredients.map((i) => ({
      ...i,
      quantity: scaleQuantity(i.quantity, factor),
      price: scalePrice(i.price ?? "", factor),
    })),
  };
}
