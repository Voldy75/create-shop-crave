"use client";

/**
 * Permission to send a user's data to the AI provider, for the /m tree. App
 * Store guideline 5.1.2(i) wants it asked before the first send, so every AI
 * call under /m awaits askAiConsent() first. The sheet is
 * components/mobile/AiConsentSheet, mounted once in the /m layout.
 *
 * Kept on this device under `crave_`, so signing out clears it and the next
 * person is asked again. Change the notice → bump AI_NOTICE_VERSION, and
 * everyone is asked again.
 */

import { useSyncExternalStore } from "react";

export const AI_NOTICE_VERSION = "2026-12-13";
const KEY = "crave_aiConsent";

/** What leaves the device, in the order people meet it. */
export const AI_NOTICE = [
  "What you type to Bo, and food photos you ask Bo to read",
  "Your name, diet, allergies, tastes and goals",
  "Your location, if you turned it on, to suggest places nearby",
  "Meals you logged, for coaching and Bo’s evening message",
  "Your Swiggy addresses, cart and order details, when Bo orders for you",
];

let asking: { promise: Promise<boolean>; resolve: (ok: boolean) => void } | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function hasAiConsent(): boolean {
  try {
    return localStorage.getItem(KEY) === AI_NOTICE_VERSION;
  } catch {
    return false;
  }
}

/** True once the user has agreed; asks if they have not. Never ask twice at once. */
export function askAiConsent(): Promise<boolean> {
  if (hasAiConsent()) return Promise.resolve(true);
  if (!asking) {
    let resolve!: (ok: boolean) => void;
    const promise = new Promise<boolean>((r) => { resolve = r; });
    asking = { promise, resolve };
    changed();
  }
  return asking.promise;
}

/** The sheet's answer. */
export function answerAiConsent(agreed: boolean) {
  if (agreed) {
    try {
      localStorage.setItem(KEY, AI_NOTICE_VERSION);
    } catch {
      /* storage refused: this answer still counts, the next call asks again */
    }
  }
  asking?.resolve(agreed);
  asking = null;
  changed();
}

export function withdrawAiConsent() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing was stored */
  }
  changed();
}

export const useAiConsent = () => useSyncExternalStore(subscribe, hasAiConsent, () => false);
export const useAiConsentAsking = () => useSyncExternalStore(subscribe, () => asking !== null, () => false);
