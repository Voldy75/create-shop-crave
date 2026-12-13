/** Calling /api/coach from the browser. Shared by the web Coach tab and /m/plan/coach. */

import { lastNDates } from "./nutrition";
import type { MealLog, NutritionGoals } from "./types";

export interface Insight {
  title: string;
  body: string;
  severity: "info" | "nudge" | "warn";
}

// warn first, so things to act on are above the fold.
const SEVERITY_ORDER: Record<Insight["severity"], number> = { warn: 0, nudge: 1, info: 2 };

export function buildCoachPayload(logs: MealLog[], goals: NutritionGoals, dietaryPreferences: string[], favoriteCuisines: string[]) {
  // Limit to last 7 days to keep tokens cheap
  const cutoffSet = new Set(lastNDates(7));
  return {
    logs: logs
      .filter((l) => cutoffSet.has(l.date))
      .slice(0, 40)
      .map(({ date, mealType, name, calories, protein, carbs, fat }) => ({ date, mealType, name, calories, protein, carbs, fat })),
    goals: {
      dailyCalories: goals.dailyCalories,
      protein: goals.protein,
      carbs: goals.carbs,
      fat: goals.fat,
      goal: goals.goal,
    },
    dietaryPreferences,
    // Soft taste signal — kept separate from the strict dietary array on
    // purpose; see lib/taste-prompt.ts.
    favoriteCuisines,
  };
}

/**
 * Ask for insights, calling `onInsights` with a fuller, sorted list as each one
 * finishes. Throws an Error, with the server's `code` when it sent one.
 */
export async function streamInsights(
  payload: ReturnType<typeof buildCoachPayload>,
  onInsights: (insights: Insight[]) => void,
): Promise<void> {
  const res = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "insights", ...payload }),
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({} as { message?: string; error?: string }));
    throw Object.assign(new Error(data.message || data.error || "Coach failed"), { code: data.error });
  }

  // NDJSON: one JSON object per line, each a progressively-fuller partial.
  let received = false;
  const readLine = (line: string) => {
    if (!line.trim()) return;
    let partial: { insights?: Insight[]; _error?: string; message?: string; _done?: boolean };
    try {
      partial = JSON.parse(line);
    } catch {
      return; // a garbled line; the next partial repeats its content
    }
    if (partial._error) throw Object.assign(new Error(partial.message || "Stream interrupted"), { code: partial._error });
    // Only fully-formed insights: half-generated ones shouldn't render half-cards.
    const complete = (partial.insights ?? []).filter((i) => i?.title && i?.body && i?.severity in SEVERITY_ORDER);
    if (complete.length === 0) return;
    received = true;
    onInsights(complete.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]));
  };

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? ""; // keep the trailing incomplete line for the next chunk
    lines.forEach(readLine);
  }
  readLine(buf);
  if (!received) throw new Error("No insights received");
}
