/** With Bo switched off, a saved profile can still be found and deleted, but not created. */
import { beforeEach, expect, test, vi } from "vitest";

const db = vi.hoisted(() => ({ saved: true, withdrawn: 0 }));
vi.mock("@/lib/auth-guard", () => ({ requireUser: async () => ({ user: { id: "u" } }) }));
vi.mock("@/lib/feature-flags-server", () => ({ getServerFlag: async () => false }));
vi.mock("@/lib/bo/food-profile", () => ({
  BO_NOTICE_VERSION: "1",
  ConsentRequiredError: class extends Error {},
  ProfileInputError: class extends Error {},
  getFoodProfile: async () => ({ consent: { profile: db.saved }, profile: db.saved ? {} : null }),
  withdrawProfileConsent: async () => {
    db.saved = false;
    db.withdrawn++;
  },
}));
const { POST } = await import("@/app/api/bo/consent/route");
const { GET } = await import("@/app/api/bo/profile/route");
const post = (body: object) => POST(new Request("https://app.example", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => void Object.assign(db, { saved: true, withdrawn: 0 }));

test("finds and deletes the saved profile, then reads as not there", async () => {
  expect(await (await GET()).json()).toMatchObject({ boOff: true, consent: { profile: true } });
  const res = await post({ purpose: "bo_profile", grant: false });
  expect(await res.json()).toMatchObject({ boOff: true, consent: { profile: false } });
  expect(db.withdrawn).toBe(1);
  expect((await GET()).status).toBe(404);
});

test("cannot opt in", async () => {
  expect((await post({ purpose: "bo_profile", grant: true, ageConfirmed: true, noticeVersion: "1" })).status).toBe(404);
});
