"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Sheet } from "./Sheet";
import { buildSwiggyInstamartLink } from "@/lib/deeplinks";
import { setActiveRecipe } from "@/lib/mobile-handoff";
import type { MealSlot } from "@/lib/storage";
import type { MealType } from "@/lib/types";

/** Add, change or clear one planned meal. */
export function MealSlotSheet({ day, meal, slot, onSave, onClose }: {
  day: string;
  meal: MealType;
  slot: MealSlot | undefined;
  onSave: (slot: MealSlot | undefined) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [dish, setDish] = useState(slot?.dish ?? "");
  const name = dish.trim();
  const recipe = slot?.recipe;
  // A diet-chart meal carries only calories; there is no recipe to open.
  const hasRecipe = Boolean(recipe && (recipe.ingredients.length > 0 || recipe.instructions.length > 0));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    // A new dish must not keep the old dish's recipe.
    onSave(name === slot?.dish ? slot : { dish: name });
  };

  return (
    <Sheet title={`${day} ${meal}`} onClose={onClose}>
      <form className="vstack" style={{ gap: 12, flex: "none" }} onSubmit={save}>
        <label className="vstack" style={{ gap: 6 }}>
          <span className="t-micro">What&rsquo;s the plan?</span>
          <input className="pf-in" style={{ flex: "none", height: 48, fontSize: 16 }} value={dish} onChange={(e) => setDish(e.target.value)} placeholder="Dal and rice" maxLength={120} />
        </label>
        <button className="pill-primary" type="submit" disabled={!name} style={{ width: "100%", opacity: name ? 1 : 0.5 }}>Save</button>
      </form>
      {slot && (
        <>
          {hasRecipe && (
            <button className="pill-secondary" style={{ width: "100%", flex: "none" }} onClick={() => { setActiveRecipe(recipe!); router.push("/m/recipe"); }}>Open recipe</button>
          )}
          <a className="pill-secondary" style={{ width: "100%", flex: "none" }} href={buildSwiggyInstamartLink(`${slot.dish} ingredients`)} target="_blank" rel="noopener noreferrer">
            Find ingredients on Instamart <ExternalLink width={14} height={14} aria-hidden />
          </a>
          <button className="t-cap" style={{ background: "none", border: "none", minHeight: 44, color: "var(--text-red)", fontWeight: 700, flex: "none" }} onClick={() => onSave(undefined)}>Remove from plan</button>
        </>
      )}
    </Sheet>
  );
}
