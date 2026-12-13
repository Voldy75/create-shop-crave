/** "What Bo noticed" on the home screen, shared by web and mobile. */

import { dayTotals, lastNDates, localDateKey } from "./nutrition";
import type { MealLog, NutritionGoals } from "./types";

/** ITEM 9's window. Two days is short on purpose — it is "what have you been
 *  eating lately", not a trend line. The tracker owns longer horizons. */
export const PAST_DAYS = 2;

export interface Suggestion {
  id: string;
  title: string;
  /** What in the data produced this. Rendered, so no suggestion is unexplained. */
  because: string;
  href: string;
  cta: string;
}

/**
 * Suggestions from the last two days of real logs. Every branch names the
 * number it is reacting to, and if there is nothing to react to the list is
 * empty rather than padded with generic advice.
 */
export function buildSuggestions(
  logs: MealLog[],
  goals: NutritionGoals | null,
  dietaryPreferences: string[],
  links: { log: string; chat: string },
): Suggestion[] {
  const dates = lastNDates(PAST_DAYS);
  const windowLogs = logs.filter((l) => dates.includes(l.date));
  const out: Suggestion[] = [];

  if (windowLogs.length === 0) {
    out.push({
      id: "first-log",
      title: "Log something you ate",
      because: "Nothing logged in the last two days",
      href: links.log,
      cta: "Open the tracker",
    });
    return out;
  }

  const today = localDateKey();
  const todayTotals = dayTotals(logs, today);

  if (goals) {
    const kcalLeft = Math.round(goals.dailyCalories - todayTotals.calories);
    if (kcalLeft > 250) {
      out.push({
        id: "kcal-left",
        title: `About ${kcalLeft} kcal left today`,
        because: `${Math.round(todayTotals.calories)} of ${goals.dailyCalories} logged so far`,
        href: links.chat,
        cta: "Ask Bo for something that fits",
      });
    }

    // Protein over the window, compared with the window's worth of the goal.
    const windowProtein = windowLogs.reduce((s, l) => s + (l.protein ?? 0), 0);
    const target = goals.protein * PAST_DAYS;
    if (target > 0 && windowProtein < target * 0.8) {
      out.push({
        id: "protein",
        title: "Protein is running behind",
        because: `${Math.round(windowProtein)}g over ${PAST_DAYS} days against a ${goals.protein}g daily goal`,
        href: links.chat,
        cta: "Ask for a high-protein meal",
      });
    }
  }

  // Repetition is a real, checkable observation about the window.
  const names = windowLogs.map((l) => l.name?.toLowerCase()).filter(Boolean) as string[];
  const counts = new Map<string, number>();
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
  const repeated = [...counts.entries()].find(([, c]) => c >= 3);
  if (repeated) {
    out.push({
      id: "variety",
      title: "Same meal three times",
      because: `"${repeated[0]}" appears ${repeated[1]} times in the last ${PAST_DAYS} days`,
      href: links.chat,
      cta: "Ask for something different",
    });
  }

  if (dietaryPreferences.length > 0 && out.length < 3) {
    out.push({
      id: "prefs",
      title: "Something new that still fits",
      because: `Respecting ${dietaryPreferences.slice(0, 3).join(", ")}`,
      href: links.chat,
      cta: "Ask Bo",
    });
  }

  return out.slice(0, 3);
}
