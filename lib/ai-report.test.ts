import { expect, test } from "vitest";
import { MAX_NOTE, parseReport } from "./ai-report";

const good = { source: "chat", reason: "unsafe", note: "  has peanuts ", content: "Add peanut butter" };

test("keeps a valid report and cuts long text", () => {
  expect(parseReport(good)).toEqual({ source: "chat", reason: "unsafe", note: "has peanuts", content: "Add peanut butter" });
  const long = parseReport({ ...good, note: "n".repeat(9_999), content: "c".repeat(99_999) });
  expect(long?.note).toHaveLength(MAX_NOTE);
  expect(long?.content).toHaveLength(8_000);
  expect(parseReport({ ...good, note: " " })?.note).toBeNull();
});

test("refuses anything else", () => {
  for (const bad of [null, "x", {}, { ...good, source: "web" }, { ...good, reason: "meh" }, { ...good, content: " " }, { ...good, content: 5 }]) {
    expect(parseReport(bad)).toBeNull();
  }
});
