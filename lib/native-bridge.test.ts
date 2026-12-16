import { describe, expect, it } from "vitest";
import { pushTapPath } from "./native-bridge";

describe("pushTapPath", () => {
  it("opens app pages", () => {
    expect(pushTapPath({ url: "/m/plan" })).toBe("/m/plan");
    expect(pushTapPath({ url: "/m" })).toBe("/m");
    expect(pushTapPath({ url: "/m?tab=1" })).toBe("/m?tab=1");
  });
  it("ignores anything else", () => {
    for (const url of ["//evil.example/m", "https://evil.example/m", "/mx", "/planner", "", 5]) {
      expect(pushTapPath({ url })).toBeNull();
    }
    expect(pushTapPath(null)).toBeNull();
    expect(pushTapPath({})).toBeNull();
  });
});
