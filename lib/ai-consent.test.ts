import { beforeEach, expect, test, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

const load = () => import("./ai-consent");

test("agreeing answers every waiting call, and nobody is asked again", async () => {
  const c = await load();
  const first = c.askAiConsent();
  expect(c.askAiConsent()).toBe(first);
  c.answerAiConsent(true);
  expect(await first).toBe(true);
  expect(await c.askAiConsent()).toBe(true);
});

test("declining sends nothing, and the next try asks again", async () => {
  const c = await load();
  const first = c.askAiConsent();
  c.answerAiConsent(false);
  expect(await first).toBe(false);
  expect(c.hasAiConsent()).toBe(false);
  expect(c.askAiConsent()).not.toBe(first);
});

test("withdrawing, or a changed notice, means asking again", async () => {
  const c = await load();
  void c.askAiConsent();
  c.answerAiConsent(true);
  c.withdrawAiConsent();
  expect(c.hasAiConsent()).toBe(false);
  localStorage.setItem("crave_aiConsent", "an older notice");
  expect(c.hasAiConsent()).toBe(false);
});
