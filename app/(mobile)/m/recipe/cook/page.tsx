"use client";

/**
 * Cook mode — the mobile twin of web /recipes/[slug]/cook, with the same rules:
 *  - no timer and no hands-free row, because neither exists;
 *  - "in kitchen" is lib/pantry's keyword guess, so every row can be corrected;
 *  - quantity, row price and total scale together (lib/scale-recipe).
 */

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChefHat } from "lucide-react";
import { SpotifyNudge } from "@/components/SpotifyNudge";
import { ServingsStepper } from "@/components/mobile/ServingsStepper";
import { getActiveRecipe, setActiveRecipe, setBuyList } from "@/lib/mobile-handoff";
import { mascotComponentFor } from "@/lib/ingredient-mascot";
import { looksPantry } from "@/lib/pantry";
import { parseNumeric } from "@/lib/nutrition";
import { logRecipe } from "@/lib/recipe-actions";
import { scaleRecipe, servingsOf } from "@/lib/scale-recipe";
import type { RecipeData } from "@/lib/types";

/** Add or drop a key, returning a new Set so React sees the change. */
function toggled<T>(prev: Set<T>, key: T): Set<T> {
  const next = new Set(prev);
  if (!next.delete(key)) next.add(key);
  return next;
}

export default function MobileCook() {
  const router = useRouter();
  const [recipe, setRecipe] = useState<RecipeData | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<"ingredients" | "steps">("ingredients");
  const [servings, setServings] = useState(2);
  const [got, setGot] = useState<Set<number>>(new Set());
  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set());
  const [have, setHave] = useState<Set<number>>(new Set());

  useEffect(() => {
    // sessionStorage read after mount: it cannot run on the server.
    /* eslint-disable react-hooks/set-state-in-effect */
    const r = getActiveRecipe();
    setRecipe(r);
    if (r) {
      setServings(servingsOf(r));
      setHave(new Set(r.ingredients.flatMap((ing, i) => (looksPantry(ing.item) ? [i] : []))));
    }
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const scaled = useMemo(() => (recipe ? scaleRecipe(recipe, servings) : null), [recipe, servings]);

  if (!hydrated) return <div style={{ minHeight: "100dvh", background: "var(--m-cream)" }} />;

  if (!scaled) {
    return (
      <div className="vstack" style={{ minHeight: "100dvh", background: "var(--m-cream)", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, textAlign: "center" }}>
        <ChefHat width={40} height={40} style={{ color: "var(--figure-accent)" }} aria-hidden />
        <span className="t-h1">Nothing to cook yet</span>
        <span className="t-body-soft" style={{ maxWidth: 270 }}>Pick a recipe first, then start cooking from there.</span>
        <button className="pill-primary" style={{ padding: "0 22px" }} onClick={() => router.push("/m/chat")}>Find something to cook</button>
      </div>
    );
  }

  const missing = scaled.ingredients.filter((_, i) => !have.has(i));
  const missingTotal = missing.reduce((s, i) => s + parseNumeric(i.price), 0);
  const allDone = scaled.instructions.length > 0 && doneSteps.size === scaled.instructions.length;

  const buyMissing = () => {
    // Only the rows the user does not already have.
    setActiveRecipe(scaled);
    setBuyList({ recipeName: scaled.name, items: missing });
    router.push("/m/buy/platform");
  };

  return (
    <div className="vstack" style={{ height: "100dvh", overflow: "hidden", background: "var(--m-cream)", padding: "calc(env(safe-area-inset-top, 12px) + 8px) 20px calc(20px + env(safe-area-inset-bottom, 0px))", gap: 14 }}>
      <div className="hstack" style={{ gap: 10 }}>
        <button className="icon-btn" onClick={() => router.back()} aria-label="Back" style={{ flex: "none" }}><ArrowLeft width={20} height={20} /></button>
        <div className="vstack grow" style={{ gap: 0, minWidth: 0 }}>
          <span className="t-h1 clip">{scaled.name}</span>
          <span className="t-cap">{[scaled.prepTime, scaled.nutritionEstimate?.calories].filter(Boolean).join(" · ")}</span>
        </div>
      </div>

      <div className="hstack" style={{ gap: 8 }}>
        <button className={`chip ${tab === "ingredients" ? "chip-active" : ""}`} aria-pressed={tab === "ingredients"} onClick={() => setTab("ingredients")}>Ingredients</button>
        <button className={`chip ${tab === "steps" ? "chip-active" : ""}`} aria-pressed={tab === "steps"} onClick={() => setTab("steps")}>
          Steps{scaled.instructions.length > 0 ? ` ${doneSteps.size}/${scaled.instructions.length}` : ""}
        </button>
      </div>

      <div className="scroll vstack" style={{ flex: 1, gap: 10, paddingBottom: 12 }}>
        {tab === "ingredients" ? (
          <>
            <div className="hstack" style={{ justifyContent: "flex-end", padding: "0 2px 4px" }}>
              <ServingsStepper value={servings} onChange={setServings} />
            </div>
            {scaled.ingredients.map((ing, i) => {
              const Mascot = mascotComponentFor(ing.item);
              const on = got.has(i);
              const owned = have.has(i);
              const price = parseNumeric(ing.price);
              return (
                <div key={i} className="row" style={{ padding: "0 6px 0 14px", gap: 8, flex: "none" }}>
                  <button
                    className="hstack grow"
                    onClick={() => setGot((p) => toggled(p, i))}
                    aria-pressed={on}
                    aria-label={`${[ing.quantity, ing.item].filter(Boolean).join(" ")}, ready`}
                    style={{ gap: 12, minWidth: 0, minHeight: 56, background: "none", border: "none", padding: 0, textAlign: "left" }}
                  >
                    <Tick on={on} />
                    <Mascot width={28} height={28} style={{ flex: "none" }} aria-hidden />
                    <span className="t-body grow" style={{ minWidth: 0, textDecoration: on ? "line-through" : "none" }}>
                      {ing.quantity && <b>{ing.quantity} </b>}{ing.item}
                    </span>
                  </button>
                  <button
                    className="t-cap"
                    onClick={() => setHave((p) => toggled(p, i))}
                    aria-label={owned ? `${ing.item}: in your kitchen. Mark as needed` : `${ing.item}: needed. Mark as in your kitchen`}
                    style={{ flex: "none", minHeight: 44, padding: "0 8px", background: "none", border: "none", fontWeight: 700, color: owned ? "var(--m-ink-soft)" : "var(--text-burnt)" }}
                  >
                    {owned ? "in kitchen" : price > 0 ? `need · ₹${price}` : "need"}
                  </button>
                </div>
              );
            })}
            <span className="t-cap">Bo guessed what is in your kitchen from the names. Tap “need” or “in kitchen” to correct it.</span>
          </>
        ) : (
          <>
            {scaled.instructions.map((step, i) => {
              const on = doneSteps.has(i);
              return (
                <button key={i} className="row" onClick={() => setDoneSteps((p) => toggled(p, i))} aria-pressed={on} style={{ width: "100%", border: "none", textAlign: "left", alignItems: "flex-start", flex: "none" }}>
                  <Tick on={on} label={i + 1} />
                  <span className="t-body grow" style={{ fontSize: 16, lineHeight: 1.5, color: on ? "var(--m-ink-soft)" : "var(--m-ink)", textDecoration: on ? "line-through" : "none" }}>{step}</span>
                </button>
              );
            })}
            {scaled.instructions.length === 0 && <span className="t-body-soft">This one came without steps. Ask Bo for the full recipe.</span>}
            <SpotifyNudge dishName={scaled.name} />
          </>
        )}
      </div>

      {tab === "ingredients" && missing.length > 0 ? (
        <button className="pill-lime" style={{ width: "100%", flex: "none" }} onClick={buyMissing}>
          Buy the {missing.length} you need{missingTotal > 0 ? ` · ~₹${missingTotal}` : ""}
        </button>
      ) : (
        <button className={allDone ? "pill-primary" : "pill-secondary"} style={{ width: "100%", flex: "none" }} onClick={() => { logRecipe(scaled); router.push("/m/log"); }}>
          I ate this, log it
        </button>
      )}
    </div>
  );
}

function Tick({ on, label }: { on: boolean; label?: number }) {
  return (
    <span
      aria-hidden
      style={{
        width: 28, height: 28, borderRadius: label ? "50%" : 9, flex: "none",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        background: on ? "var(--m-forest)" : "transparent",
        color: on ? "var(--m-on-deep)" : "var(--m-ink)",
        boxShadow: on ? "none" : "inset 0 0 0 2px var(--m-ink-soft)",
        font: "800 14px var(--m-font-display)",
      }}
    >
      {on ? <Check width={16} height={16} strokeWidth={3} /> : label}
    </span>
  );
}
