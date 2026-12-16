"use client";

/**
 * Coach — the mobile twin of the Insights card on web's Coach tab. Bo reads the
 * last 7 days of logs and says what stands out. It runs on a tap, not on open,
 * because each run uses one of the day's free AI calls.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Info, Lightbulb, RefreshCw, Sparkles } from "lucide-react";
import { useUser } from "@/app/context/UserContext";
import { BoBowl } from "@/components/mascots";
import { GoalsSheet } from "@/components/mobile/GoalsSheet";
import { ReportAi } from "@/components/mobile/ReportAi";
import { askAiConsent } from "@/lib/ai-consent";
import { buildCoachPayload, streamInsights, type Insight } from "@/lib/coach-client";
import { getMealLogs, getNutritionGoals } from "@/lib/storage";

const STYLE = {
  info: { tint: "tint-lav", color: "var(--text-plum)", Icon: Info },
  nudge: { tint: "tint-green", color: "var(--figure-accent)", Icon: Lightbulb },
  warn: { tint: "tint-peach", color: "var(--text-burnt)", Icon: AlertTriangle },
};

export default function MobileCoach() {
  const router = useRouter();
  const { user, hydrated, dietaryPreferences, favoriteCuisines } = useUser();
  const [logCount, setLogCount] = useState<number | null>(null);
  const [hasGoals, setHasGoals] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // localStorage read after mount: it cannot run on the server.
    setLogCount(getMealLogs().length);
    setHasGoals(getNutritionGoals() !== null);
  }, []);

  const run = async () => {
    const goals = getNutritionGoals();
    if (!goals || !(await askAiConsent())) return;
    setLoading(true);
    setError(null);
    setInsights([]);
    try {
      await streamInsights(buildCoachPayload(getMealLogs(), goals, dietaryPreferences, favoriteCuisines), setInsights);
    } catch (e) {
      const err = e as Error & { code?: string };
      setError(err.code === "rate_limit_exceeded" ? "That’s today’s free AI limit. It resets tomorrow." : err.message || "Couldn’t get insights right now.");
    } finally {
      setLoading(false);
    }
  };

  // The first thing missing, if any. Each one has its own button.
  const gate = !user
    ? { text: "Sign in and Bo can read your logs and tell you what stands out.", cta: "Sign in", go: () => router.push("/m/onboarding") }
    : !hasGoals
      ? { text: "Bo needs your daily goals to compare your meals against.", cta: "Set goals", go: () => setGoalsOpen(true) }
      : (logCount ?? 0) < 2
        ? { text: "Log at least two meals so Bo has something to work with.", cta: "Log a meal", go: () => router.push("/m/log") }
        : null;

  return (
    <div className="vstack" style={{ minHeight: "100dvh", background: "var(--m-cream)", padding: "calc(env(safe-area-inset-top, 12px) + 8px) 20px 30px", gap: 14 }}>
      <div className="hstack">
        <button className="icon-btn" onClick={() => router.back()} aria-label="Back"><ArrowLeft width={20} height={20} /></button>
        <span className="t-h1 grow" style={{ textAlign: "center", marginRight: 42 }}>Coach</span>
      </div>

      {hydrated && logCount !== null && (
        <>
          <div className="card tint-lav hstack" style={{ boxShadow: "none", padding: "14px 16px", gap: 12 }}>
            <BoBowl width={42} height={42} style={{ flex: "none" }} />
            <span className="t-body grow">{gate ? gate.text : "What stands out in your last 7 days of meals."}</span>
          </div>

          {error && <p className="t-body" role="alert" style={{ color: "var(--text-red)" }}>{error}</p>}

          <div className="vstack" style={{ gap: 10 }} aria-live="polite">
            {insights.map((ins, i) => {
              const { tint, color, Icon } = STYLE[ins.severity];
              return (
                <div key={i} className={`card ${tint} hstack`} style={{ boxShadow: "none", padding: "14px 16px", gap: 12, alignItems: "flex-start" }}>
                  <Icon width={20} height={20} style={{ color, flex: "none", marginTop: 2 }} aria-hidden />
                  <div className="vstack grow" style={{ gap: 3, minWidth: 0 }}>
                    <span className="t-h2">{ins.title}</span>
                    <span className="t-body">{ins.body}</span>
                  </div>
                </div>
              );
            })}
            {loading && <span className="t-body-soft">{insights.length ? "More on the way…" : "Looking at your last 7 days…"}</span>}
            {!loading && insights.length > 0 && (
              <ReportAi source="coach" content={insights.map((i) => `${i.title}: ${i.body}`).join("\n")} />
            )}
          </div>

          {gate ? (
            <button className="pill-primary" style={{ width: "100%" }} onClick={gate.go}>{gate.cta}</button>
          ) : (
            <button className={insights.length ? "pill-secondary" : "pill-primary"} style={{ width: "100%", opacity: loading ? 0.5 : 1 }} disabled={loading} onClick={run}>
              {insights.length ? <RefreshCw width={16} height={16} aria-hidden /> : <Sparkles width={16} height={16} aria-hidden />}
              {insights.length ? "Look again" : "Get insights"}
            </button>
          )}
        </>
      )}

      {goalsOpen && <GoalsSheet onClose={() => setGoalsOpen(false)} onSaved={() => setHasGoals(true)} />}
    </div>
  );
}
