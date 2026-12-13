import { afterEach, expect, test, vi } from "vitest";
import { streamInsights, type Insight } from "./coach-client";

const payload = {} as Parameters<typeof streamInsights>[0];
const reply = (body: string, status = 200) => vi.stubGlobal("fetch", async () => new Response(body, { status }));
const info = { title: "Info", body: "b", severity: "info" };
const warn = { title: "Warn", body: "b", severity: "warn" };
afterEach(() => vi.unstubAllGlobals());

test("shows finished insights only, most urgent first", async () => {
  // The last line has no newline: it must still be read.
  reply(`${JSON.stringify({ insights: [info, { title: "Half" }] })}\nnot json\n${JSON.stringify({ insights: [info, warn] })}`);
  const seen: Insight[][] = [];
  await streamInsights(payload, (i) => seen.push(i));
  expect(seen.map((s) => s.map((i) => i.title))).toEqual([["Info"], ["Warn", "Info"]]);
});

test("passes on the server's error code, before and during the stream", async () => {
  reply(JSON.stringify({ error: "rate_limit_exceeded" }), 429);
  await expect(streamInsights(payload, () => {})).rejects.toMatchObject({ code: "rate_limit_exceeded" });
  reply(JSON.stringify({ _error: "stream_error", message: "Stopped" }) + "\n");
  await expect(streamInsights(payload, () => {})).rejects.toMatchObject({ code: "stream_error", message: "Stopped" });
});

test("an empty stream is an error, not silence", async () => {
  reply("");
  await expect(streamInsights(payload, () => {})).rejects.toThrow("No insights received");
});
