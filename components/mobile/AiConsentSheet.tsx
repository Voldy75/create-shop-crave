"use client";

import { Check } from "lucide-react";
import { AI_NOTICE, answerAiConsent, useAiConsentAsking } from "@/lib/ai-consent";
import { LegalLinks } from "@/components/mobile/LegalLinks";
import { Sheet } from "@/components/mobile/Sheet";

/** Asks before anything is sent to the AI provider. Mounted once, in the /m layout. */
export function AiConsentSheet() {
  if (!useAiConsentAsking()) return null;
  return (
    <Sheet title="Can Bo use AI for this?" sub="Bo’s answers come from Google’s Gemini AI" onClose={() => answerAiConsent(false)}>
      <div className="vstack" style={{ gap: 10 }}>
        <span className="t-body">If you agree, meshi sends Google what Bo needs to answer you:</span>
        <ul className="vstack" style={{ gap: 8, margin: 0, padding: 0, listStyle: "none" }}>
          {AI_NOTICE.map((item) => (
            <li key={item} className="hstack" style={{ gap: 10, alignItems: "flex-start" }}>
              <Check width={17} height={17} style={{ color: "var(--figure-accent)", flex: "none", marginTop: 2 }} aria-hidden />
              <span className="t-body">{item}</span>
            </li>
          ))}
        </ul>
        <span className="t-cap">
          If you add your own AI key, your chats go to that provider instead: Google, OpenAI or Anthropic. You can change
          your mind in Profile → Account → Your data. See <LegalLinks />.
        </span>
      </div>
      <div className="vstack" style={{ gap: 14 }}>
        <button type="button" className="pill-primary" style={{ width: "100%" }} onClick={() => answerAiConsent(true)}>
          Agree and continue
        </button>
        <button type="button" className="pill-secondary" style={{ width: "100%" }} onClick={() => answerAiConsent(false)}>
          Not now
        </button>
      </div>
    </Sheet>
  );
}
