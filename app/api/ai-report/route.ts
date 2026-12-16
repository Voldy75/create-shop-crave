import { requireUser } from "@/lib/auth-guard";
import { parseReport } from "@/lib/ai-report";
import { createServiceClient } from "@/lib/supabase/server";

export const maxDuration = 10;

const DAILY_LIMIT = 20;

/** Store a report about an AI answer (scripts/sql/ai-reports.sql). Open to restricted accounts too. */
export async function POST(req: Request) {
  const guard = await requireUser();
  if (guard instanceof Response) return guard;

  const report = parseReport(await req.json().catch(() => null));
  if (!report) return Response.json({ error: "invalid_body" }, { status: 400 });

  const sb = await createServiceClient();
  const { count, error: countError } = await sb
    .from("ai_reports")
    .select("id", { count: "exact", head: true })
    .eq("user_id", guard.user.id)
    .gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
  if (!countError && (count ?? 0) >= DAILY_LIMIT) return Response.json({ error: "too_many_reports" }, { status: 429 });

  const { error } = countError ? { error: countError } : await sb.from("ai_reports").insert({ user_id: guard.user.id, ...report });
  if (error) {
    console.error("ai-report:", error.message);
    return Response.json({ error: "not_saved" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
