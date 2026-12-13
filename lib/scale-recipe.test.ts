import { expect, test } from "vitest";
import { scalePrice, scaleQuantity, scaleRecipe } from "./scale-recipe";

test("scales plain, fraction and mixed quantities, and leaves words alone", () => {
  expect(scaleQuantity("500 g", 0.5)).toBe("250 g");
  expect(scaleQuantity("1/2 cup", 2)).toBe("1 cup");
  expect(scaleQuantity("1 1/2 cups", 2)).toBe("3 cups");
  expect(scaleQuantity("½ tsp", 3)).toBe("1.5 tsp");
  expect(scaleQuantity("a pinch", 4)).toBe("a pinch");
});

test("price and servings move together", () => {
  expect(scalePrice("₹180", 2)).toBe("₹360");
  const r = scaleRecipe({ name: "x", description: "", servings: 2, ingredients: [{ item: "rice", quantity: "100 g", price: "₹20" }], instructions: [] }, 4);
  expect(r.servings).toBe(4);
  expect(r.ingredients[0]).toMatchObject({ quantity: "200 g", price: "₹40" });
});
