import { expect, test } from "vitest";
import { buildPlan, type GeneratedDay } from "./diet-chart";

const meal = (mealType: "lunch" | "dinner", dish: string) => ({ mealType, dish, calories: 500, protein: 20, carbs: 50, fat: 10 });
const days: GeneratedDay[] = [{ day: "Monday", meals: [meal("lunch", "Dal"), meal("dinner", "Khichdi")] }];
const mine = { Monday: { dinner: { dish: "Pizza" } }, Friday: { snack: { dish: "Fruit" } } };

test("merge keeps planned meals and fills the gaps", () => {
  const plan = buildPlan(days, mine, "merge");
  expect(plan.Monday.dinner?.dish).toBe("Pizza");
  expect(plan.Monday.lunch?.dish).toBe("Dal");
  expect(plan.Friday.snack?.dish).toBe("Fruit");
});

test("overwrite replaces the week", () => {
  const plan = buildPlan(days, mine, "overwrite");
  expect(plan.Monday.dinner?.dish).toBe("Khichdi");
  expect(plan.Friday).toBeUndefined();
});
