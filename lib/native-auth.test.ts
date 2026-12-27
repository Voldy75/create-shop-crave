/** A deep link can finish our own sign-in or open a mobile screen, nothing else. */
import { expect, test, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("@capacitor/browser", () => ({ Browser: { close: async () => {} } }));
const { completeNativeAuth, deepLinkPath, isAuthCallbackUrl } = await import("./native-auth");

test("only our own callback counts as a sign-in return", () => {
  expect(isAuthCallbackUrl("com.cravecreate.app://auth/callback?code=x")).toBe(true);
  expect(isAuthCallbackUrl("https://app.example/m?code=x")).toBe(false);
  expect(isAuthCallbackUrl("https://app.example/m#access_token=a&refresh_token=b")).toBe(false);
});

test("a code is exchanged; tokens in the link are ignored", async () => {
  const auth = { exchangeCodeForSession: vi.fn(async () => ({ error: null })), setSession: vi.fn() };
  const sb = { auth } as unknown as SupabaseClient;
  expect(await completeNativeAuth(sb, "com.cravecreate.app://auth/callback?code=x")).toBe(true);
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("x");
  expect(await completeNativeAuth(sb, "com.cravecreate.app://auth/callback#access_token=a&refresh_token=b")).toBe(false);
  expect(auth.setSession).not.toHaveBeenCalled();
});

test.each([
  ["https://app.example/m", "/m"],
  ["https://app.example/m/plan?day=2", "/m/plan?day=2"],
  ["https://app.example/m/../api/usage", null],
  ["https://app.example/mx", null],
  ["https://app.example//evil.example/m/", null],
  ["not a url", null],
])("%s opens %s", (url, path) => expect(deepLinkPath(url)).toBe(path));
