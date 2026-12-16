/** Reporting an AI answer from inside the app (Google Play asks for this). Shared by the sheet and the route. */

export const REPORT_SOURCES = ["chat", "bo", "coach", "diet_chart", "meal_photo"] as const;
export type ReportSource = (typeof REPORT_SOURCES)[number];

export const REPORT_REASONS = [
  { id: "offensive", label: "Offensive or hateful" },
  { id: "unsafe", label: "Unsafe, such as an allergy or health risk" },
  { id: "wrong", label: "Wrong or misleading" },
  { id: "other", label: "Something else" },
] as const;
type ReportReason = (typeof REPORT_REASONS)[number]["id"];

/** Same limits as the checks in scripts/sql/ai-reports.sql. */
export const MAX_NOTE = 500;
const MAX_CONTENT = 8_000;

export interface AiReport {
  source: ReportSource;
  reason: ReportReason;
  note: string | null;
  content: string;
}

/** The report in a request body, or null when it is not one. Long text is cut, not refused. */
export function parseReport(body: unknown): AiReport | null {
  if (!body || typeof body !== "object") return null;
  const { source, reason, note, content } = body as Record<string, unknown>;
  if (!REPORT_SOURCES.includes(source as ReportSource)) return null;
  if (!REPORT_REASONS.some((r) => r.id === reason)) return null;
  if (typeof content !== "string" || !content.trim()) return null;
  return {
    source: source as ReportSource,
    reason: reason as ReportReason,
    note: typeof note === "string" && note.trim() ? note.trim().slice(0, MAX_NOTE) : null,
    content: content.slice(0, MAX_CONTENT),
  };
}
