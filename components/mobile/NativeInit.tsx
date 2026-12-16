"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/app/context/UserContext";
import { useAiConsent } from "@/lib/ai-consent";
import { isNative, initDeepLinks, initKeyboard, registerNativePush } from "@/lib/native-bridge";

/**
 * Mounted once in the /m shell. On the Capacitor native runtime it wires
 * deep-link returns (OAuth bounces) into client navigation and, once someone is
 * signed in and has agreed to AI use, registers the device for push. No-op in the browser PWA — every
 * call feature-detects first.
 */
export default function NativeInit() {
  const router = useRouter();
  const userId = useUser().user?.id;
  const aiConsent = useAiConsent();

  useEffect(() => {
    if (!isNative()) return;
    const cleanups: (() => void)[] = [];
    let cancelled = false;
    const keep = (fn: () => void) => (cancelled ? fn() : cleanups.push(fn));

    void initDeepLinks((path) => router.replace(path)).then(keep);
    void initKeyboard().then(keep);

    return () => {
      cancelled = true;
      for (const fn of cleanups) fn();
    };
  }, [router]);

  // Best-effort. Never while signed out: on iOS that would switch the previous
  // account's token back on after sign-out switched it off. Nor before AI consent:
  // Gemini writes the evening message from the user's meals.
  useEffect(() => {
    if (userId && aiConsent) void registerNativePush();
  }, [userId, aiConsent]);

  return null;
}
