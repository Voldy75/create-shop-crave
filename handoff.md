# Handoff — Crave & Create (web + mobile, unified)

Last updated: 2026-12-13. Written for a session with zero prior context.
Supersedes the two separate handoffs that lived in the web and mobile repos.

**Latest work (newest first), so a returning reader is not misled by the older
sections below:** **PRs #65 to #72 are merged and live (checked
2026-12-13)**: fixes from a security audit, plus the mobile app brought level
with the web app. See "Since Bo shipped" just below.
Before that: **Bo shipped to production on 2026-11-09** — `feat/bo-agent`
merged into `main` as PR #60 (merge commit `4bd9608`) with `bo_agent` ON, so
Bo is live for every user (see "Bo agent" and "Where Bo stands"). Before that:
the four flows from `design/BRIEFS.md` shipped — WF10 web
first-run + Preferences, WF11 web account deletion + export, F10 mobile
deletion + export, WF12 admin console — plus a mobile preferences editor and
audit logging on admin flag writes (see "WF10–WF12 + F10"). Before that: the
web tree was rebuilt against the replaced web design file (w6a–w9e), Swiggy
moved to Dynamic Client Registration, and dark-mode contrast was fixed on both
trees. Anything below that frames "Phase 10" as the most recent work is
HISTORICAL — the index directly below is the current picture.

## Since Bo shipped (2026-11-29 to 2026-12-13)

**Android release, branch `feat/android-release`, 2026-12-27**
- Owner decision: the app loads `https://create-shop-crave.vercel.app/m` (now
  the default in `capacitor.config.ts`), so every merge to `main` reaches
  installed apps at once. Roll back bad deploys in Vercel.
- The release bundle builds. Signing it needs the owner's upload key
  (`MOBILE_SETUP.md` §8, Android).

**Native polish, branch `feat/native-polish`, 2026-12-16 (not merged yet)**
- `@capacitor/keyboard`: the tab bar hides while the keyboard is open
  (`keyboard-open` on `<html>`, `--tabbar-h` in `m/mobile.css`).
- Tapping a notification opens the `/m` page in its `data.url` (`pushTapPath`).
- Android runs in an emulator; pages now stay clear of the system bars. Test the
  emulator against `next start`, not `next dev` (see `MOBILE_SETUP.md` §4).
- The owner set up the Google Play Console account.

1. **Security audit of `main` at `02c2a83`** (2026-11-29). Local sandbox, dummy
   data, production not contacted. The run is marked *incomplete*: reduced
   process, and native projects, live settings and dependencies not covered.
   **This repo is public, so the findings are not listed here.** Full report,
   with fixes and order: `~/security-audit-skill/create-shop-crave/run-1/REPORT.md`
   on the owner's machine. Keep it out of the repo, PRs and commits.
2. **PR #62, merged and live 2026-11-29 (`e9e2e9f`).**
   - `/api/agent` is retired (410). Ordering runs only through `/api/bo`.
   - Chat URLs only fill the message box; they never send or pick agent mode.
     In-app buttons send through `startChatHandoff` (`lib/chat-handoff.ts`): a
     one-time, in-memory record. Use it for any new "ask Bo" button.
   - Bo off, or flags not loading: chat is plain, and order buttons leave the
     request in the box with a note.
   - The send on arrival is deferred with `setTimeout` on purpose: `useChat`
     stops the chat when StrictMode undoes the first mount, losing the message.
   - Tested locally on web and mobile with AI calls stubbed (web with a
     temporary fake user). Live, signed out: pages 200, `/api/agent` 410.
     **Not tested:** a real signed-in chat or order since the change.
3. **PR #63, merged and live 2026-12-12.** Next 16.4.6, MCP SDK 1.32.2, sharp
   0.35.6, Capacitor iOS/Android 7.6.11, in-range transitive updates. Details
   and what is left: "Dependency advisories".
4. **PRs #65 to #72, merged and live.** Grouped under "What changed" below.
   82 tests pass on `main`; eslint's 17 errors are old.
5. **Admin console: working in production (2026-12-13), one admin.** Ad blockers
   used to blank it by hiding its `.ad-*` classes; PR #73 (live) renamed them to
   `.adm-*`. **Never name a class `ad-*`.**
   - Confirmed by the owner and the database logs: all six screens load, and
     restricting then unrestricting a user on Users saved, with both changes in
     `admin_audit_log`. Restrict takes two clicks: the first only opens the
     reason form.
   - **Not tried yet:** saving on Plans, Flags, MCP providers or Config (these
     change the live app for everyone), and banning or changing a plan or role.
     Make the first change on each a small one that is needed, then check it.

6. **Store readiness, branch `feat/store-readiness` (2026-12-13).**
   - Public `/privacy`, `/terms` and `/delete-account`. If what we collect,
     keep or share changes, update them **and** `AI_NOTICE` in `lib/ai-consent.ts`
     (bump `AI_NOTICE_VERSION` to ask everyone again).
   - Mobile asks before anything goes to AI. Call `askAiConsent()` before any new
     `/m` call to an AI route. Push registers only after a yes. Web does not ask.
   - Report under mobile AI answers, saved in `ai_reports`.
     `scripts/sql/ai-reports.sql` ran on production 2026-12-16.
   - `npm run native:setup` finishes the generated iOS and Android projects.
   - Production SQL `notifications.sql` and `swiggy-tokens.sql` ran 2026-12-13.

**Next, in order:**
1. **Live checks nobody has done yet** (owner; everything below is live but was
   only tested locally or with stand-ins):
   - One small real Bo order, approved and paid by the owner. On 2026-12-13
     production had no used approval, so the single-use step (#70) has never run
     there. If it fails, Bo refuses to order; it does not order twice.
   - Approval cards (#66): one Instamart, one Food, one free Dineout table,
     tapping Change.
   - Sign out and back in with a real account (#67), and a real push before and
     after signing out (#71). Nobody has push turned on in production.
   - The reconnect messages with a Swiggy login that has really expired
     (#65, #70).
   - The new mobile screens signed in (#68), on a real iPhone and on Android.
   - The first admin save on Plans, Flags, MCP providers and Config (item 5
     above).
2. **The rest of the private audit report.** All 20 numbered items are done in
   code; the last six are in PR #76 (see "Notifications" below). Its hardening
   and "needs validation" lists are done on `fix/audit-hardening` (see "Audit
   hardening"). Left: the SQL step under "Notifications", and a script-src
   policy. No real payment has been made yet.
3. zod 3 → 4, as its own PR, with a live AI check.
4. **ixigo travel search for Bo via Composio — merged (PR #80, `02ca02f`),
   flag OFF in production, cleared to use** (2026-12-16). Composio's instant
   `ixigo_mcp` toolkit (7 tools: flights, flight details, round-trip fare,
   hotels, flight tracking, airport cabs, short ixigo links). Search only: Bo
   finds options, the user books and pays on ixigo. No ixigo account or key;
   billed per call from the Composio balance.
   - Code: `lib/bo/travel-tools.ts` (test: `npx vitest run lib/bo/travel-tools`),
     three lines in `app/api/bo/route.ts`. Plain REST to Composio, no SDK added.
   - On only when the `bo_travel_ixigo` flag is on (fail-closed) AND
     `COMPOSIO_API_KEY` is set. Off = Bo exactly as before. Seed:
     `scripts/sql/feature-flags.sql` (not applied to production yet).
   - Only the 7 slugs in `ALLOWED` reach Bo, so a booking tool added to the
     toolkit later stays out. No approval card (no money moves). Composio gets
     a fixed `user_id`, never the user's.
   - **Commercial use: confirmed.** Composio confirmed to the owner on
     2026-12-16 that Meshi may use the ixigo capability for Bo. Keep their
     reply with the owner's records; it is not in this repo.
   - **To turn it on (owner):** set `COMPOSIO_API_KEY` in Vercel production
     and redeploy; run the `bo_travel_ixigo` insert from
     `scripts/sql/feature-flags.sql` in production Supabase; switch the flag
     on in Admin → Flags (reaches the server within ~60s); then run one real
     flight or hotel search and check the result.
   - **Not done / not verified:** no real Composio call has been made (the
     result shape is from docs; the test stubs it). Bo still needs a Swiggy
     connection before any turn, travel included. No travel card UI: results
     are text plus ixigo links. To drop the approach: delete the file and the
     route lines, or just leave the flag off.

**Buttons on cards inside web chat** ("Dine out", "Order via agent", "Book a
table") did nothing, because chat reads a hand-off only as it opens. Fixed on
`fix/in-chat-order-buttons`: "Dine out" asks in the same thread; the two
ordering buttons open a new Bo thread (`ChatVisit` in the chat page). Reopening
a saved chat on web now restores its own mode, as mobile did. Tested in a
browser with a stand-in account and stubbed replies, not with the real Bo.

### What changed in #65 to #72

**Swiggy login errors, PR #65, 2026-12-12** (`npx vitest run lib/mcp`)
- A login that stops working is told apart from Swiggy being busy
  (`lib/mcp/errors.ts`), and the user is asked to reconnect.

**Bo approval cards, PR #66, 2026-12-12** (`npx vitest run lib/bo`)
- The card's facts are read from Swiggy, never from Bo: the saved address the
  order goes to, and for Dineout the restaurant, time, deal and price
  (`get_available_slots` sends its slots only in `_meta`). All of it is read
  again before placing; any change, or an approval not recorded on this
  task, means nothing is placed and Bo asks again.
- A Swiggy write tool not listed in `lib/bo/policy.ts` is refused.
- Dineout bill payment (`cartType: DINEOUT`) is refused.

**Sign-out clears the device, PR #67, 2026-12-13** (`npx vitest run lib/account-client`)
- It uploads meals the account lacks, asks first, then wipes
  (`clearLocalAccountData`). Leave with a full page load after `signOut()`
  returns true.
- `crave_deviceOwner` ties local data to one account; a different account
  signing in clears it before any sync.
- Signing in on an empty device restores diet, allergies and tastes from Bo's
  saved profile. Without that consent, the user must set them again.

**Mobile level with web, PR #68, and iPhone fixes, PR #69, 2026-12-13**
- Chat history, cook mode, servings, week editing, goals, coach, saved places,
  search and dark mode are on `/m`. Left out: Arena (Pro-only) and "Open now"
  (no opening hours).
- Logic both trees need now lives in `lib/`; change it there, not in a page.
- Mobile text fields stay at 16px or more, or iOS zooms the page. Screens with a
  photo or map at the top opt out of the status-bar strip with `.bleed-top`.
- New store blockers are in `MOBILE_SETUP.md`: the default app address serves an
  old version, iOS needs a 15.0 minimum, and `@capacitor/keyboard` is undecided
  (since added, 2026-12-16).

**Sign-out stops notifications, PR #71, 2026-12-13** (`npx vitest run lib/push-client`)
- `releaseDevicePush` clears the account's row only where it names this
  device, and unsubscribes the browser or phone. It also runs when a
  different account signs in without a sign-out.
- Registering a device removes it from every other account's row.
- The phone registers for push only while someone is signed in, so the
  permission prompt comes after sign-in, not at first launch.
- After signing back in, web push is off until turned on again in Settings.

**Bo approvals and payments, PR #70, 2026-12-13** (`npx vitest run lib/bo`)
- An approval works once: `claimApproval` stamps `usedAt` on the request's
  event just before Swiggy is called. No schema change. A failed call uses it
  up too, so Bo has to ask again.
- If the Swiggy login stops working while a UPI payment is pending
  (`needsReconnect` in `plan.payment`), the status strip and one push say so,
  and the watch finishes by itself after a reconnect, when the chat is open.
- The payment watcher now really retries a failed connection; its own lease
  used to stop it after one try.
- **Not verified live:** either one with a real order.

**Payments, account deletion and AI limits, PR #72, 2026-12-13**
(`npx vitest run lib/billing-server.test.ts lib/ai-limits.test.ts`). No schema change.
- Pro access follows what Razorpay and Stripe report. When creating the Stripe
  webhook, enable exactly `checkout.session.completed`,
  `customer.subscription.updated` and `customer.subscription.deleted`.
- Refunding in Razorpay or Stripe does not end a pass already given: cancel
  the Stripe subscription, or set the `pro_subscriptions` row to `cancelled`.
- Bo reserves a turn's steps before the model runs (`reserveTaskSteps`) and
  returns the unused ones. `agent_task_record_steps` in SQL is now unused.
- When an account or its usage cannot be read, AI and ordering ask the user
  to try again. Everything else keeps working.
- **Not verified live:** any real payment, and Bo's Stop button on Vercel.

**Audit hardening, `fix/audit-hardening`, 2026-12-13**
- Security headers in `next.config.ts`: no framing, no plugins, `nosniff`,
  HSTS. No `script-src` yet: the inline theme script needs a hash, and Razorpay
  and Google Maps need a report-only run first.
- Store links are always built by `lib/deeplinks.ts`; the AI is told not to
  write URLs, and any in older chats are ignored.
- Bo's Pay button opens only `https` links on `swiggy.com` hosts. Seen so far:
  `mcp.swiggy.com`. If Swiggy moves its page, Pay disappears and the log says
  `bo: payment link refused, host:`; add the host in `paymentLink`.
- A payment's address is removed from the task when the payment ends.
- A saved Bo profile can be deleted while `bo_agent` is off.
- Mobile deep links open `/m` screens only, and sign-in accepts only our own
  callback with a code. Needs a real-device check before A4.
- Reconnecting Swiggy clears the previous login's refresh token.
- AI routes return a plain message on failure; the cause is in the logs. Admin
  routes still show database errors, to admins only.

**Notifications, PR #76, 2026-12-13**
(`npx vitest run lib/notifications-server lib/push-client`)
- WhatsApp goes live when the user texts their own code (shown in Settings)
  from that number. `TWILIO_AUTH_TOKEN` makes the codes: after rotating it,
  anyone still waiting has to open Settings for a new one. Connected numbers
  are not affected.
- STOP applies to every account holding the number. One account per number;
  the last one to confirm it keeps it.
- Settings are changed through `/api/notifications/*`, not from the browser.
- Web push goes only to known browser push services (`isPushService` in
  `lib/web-push.ts`). If a browser is refused, the subscribe route logs its host.
- The nightly job needs the `Authorization: Bearer` header (no `?token=`),
  skips accounts that are not active, and handles five users at a time.
- Banning a user also stops their login renewing. Someone banned before this:
  save their status again to apply it.
- **SQL to run on production AFTER the code is live, in this order:**
  `scripts/sql/notifications.sql`, then `scripts/sql/swiggy-tokens.sql`. Both
  can be re-run. Never before the code: the old settings screens write directly.
  Tested on a local Postgres 16, not on Supabase.
- `chat-usage.sql` no longer defines `check_and_increment_usage`; a new
  database needs `admin-console.sql` after it.
- **Not verified live:** a real WhatsApp message or push.

## Goal

One codebase, one backend, one design system serving a web app and a
Capacitor-wrapped iOS/Android app; plus an admin console that configures plans,
limits, and MCP providers at runtime instead of in code.

**On "the plan."** There is an original implementation plan at
`~/.claude/plans/let-s-revisit-so-far-proud-marshmallow.md` — but it is
**out-of-repo and stale** (dated 2026-08-01, so it predates all of Phase 10,
the artboard audit, and everything after). Treat it as HISTORICAL: useful for
the original reasoning, not for what is left to do. **This file plus
`MOBILE_SETUP.md` are the live source of truth for pending work** — start with
the consolidated index directly below.

## Pending work — consolidated index

Everything still to execute, most-blocking first. Each line points at the
section with the detail; this list is a map, not the territory. When you finish
something, update BOTH this index and the section it points to.
**Refreshed 2026-12-13 for the audit fixes, mobile and admin; the payment env
vars and the other owner-side blockers (A) were last checked 2026-10-24** —
items closed since the last refresh are listed at the end so nobody re-opens
them.

**Bo as an autonomous agent — SHIPPED to production 2026-11-09 (#60).**
Plan: `~/.claude/plans/hidden-booping-naur.md`. `feat/bo-agent` was merged into
`main` as PR #60 (`4bd9608`), owner's call, with the `bo_agent` flag ON: Bo is
live for every user. Gates on the merge result: tsc, check:hex and `next build`
pass; eslint's 23 errors all pre-date it on `main`. Post-deploy: `/`, `/chat`,
`/m/chat`, `/api/flags` 200, no runtime errors. **Rollback:** `bo_agent` off in
Admin → Flags hides Bo within ~60s and chat is plain `/api/chat` (the old
`/api/agent` is retired, 410). **Do NOT use Vercel instant rollback to any
deploy before PR #62 (`e9e2e9f`)**, the PR #54 deploy included: it brings back
code that was deliberately retired, and older dependencies. If code must be
undone, turn the flag off and ship a revert PR on top of `main`. Bo work from now on branches
from `main`. History: phases 1 and 2 are merged into `feat/bo-agent`,
including the Agent/Chat switch (#48), smaller Gemini calls (#49), "cook it
yourself" (#50) and the task status strip (#51). Phase 3, payment
follow-through, is merged too (#52). The Pay button, device-aware UPI and Pay another
way (item 18) are merged too (#55). Real test orders reached Swiggy's QR page; a fully paid order has not been run on this code.
The ride hand-off (item 19) is merged too (#57). Its card was tested without
the live route; the card after a booking still needs one real run.
See "Bo agent (feat/bo-agent)" near the end
for the dev database, running locally against it, and "Where Bo stands" for
what is left.

**Re-check 2026-10-24 (no code changed since 2026-10-11):** production Vercel
has Supabase ×3, `GOOGLE_GENERATIVE_AI_API_KEY` and the Maps key — still none
of the five payment vars (A1). Supabase: 6 users, **0 admins** (A2 not done),
0 MCP connections, Swiggy disabled with no client id yet, 0 active
subscriptions, no admin actions logged. Live site: `/`, `/welcome`,
`/m/settings/preferences`, `/api/flags` all 200; latest `main` deploy
succeeded. So every blocker below is still open exactly as written, except
npm audit, which grew (see D). *(Since then: A2 is done and Swiggy is live with
one connection. Production on 2026-12-13: 7 users, 1 admin.)*

**Released 2026-10-11.** [PR #33](https://github.com/Voldy75/create-shop-crave/pull/33)
merged `merge/mobile-into-web` into `main` (merge commit, history kept) and the
web project's production deploy succeeded. Smoke-tested live: `/`, `/m`,
`/recipes`, and the new `/welcome`, `/m/settings/preferences` and
`/account-deleted` all return 200; signed-out `/admin` redirects home; the
admin and account APIs return 401. What the release did NOT turn on: checkout
(A1), Swiggy (DCR migration now applied; waiting on Swiggy's allowlist), and whatever the separate mobile Vercel project serves (A6).

**A. Hard blockers — all yours, no code**
1. **Payment env vars** — the ONLY missing Vercel vars that block anything:
   `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `STRIPE_SECRET_KEY`,
   `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRO_PRICE_ID`. Without them checkout cannot
   run; the rest of the site works. The audit's payment fixes are in (#72);
   enable only the three Stripe webhook events listed under #72 in "Since Bo
   shipped". Other web vars were verified set on
   2026-09-24. → "Blocked on you" §1.
2. ~~**Seed an admin**~~ — **DONE 2026-12-13** (one account has the role). Do
   NOT set `NEXT_PUBLIC_ADMIN_EMAIL`: it would publish your email in the client
   bundle. To add another: "Blocked on you" §1, or Admin → Users.
3. **Supabase redirect URL** — add `com.cravecreate.app://auth/callback`.
   Native sign-in cannot work without it. → "Blocked on you" §3.
4. **Native accounts + builds** — toolchain is DONE (iOS runs as a dev build in
   the Simulator; Android's debug APK builds). Still needed: Apple + Play
   accounts, and running Android on an emulator/device. **Pin the Vercel alias
   FIRST** — the only irreversible step; every distributable build must
   regenerate `ios/` and `android/` against it. After #63, run `npx cap sync`
   and rebuild: the Capacitor security fix only takes effect in a new build. → `MOBILE_SETUP.md`.
5. **Google Maps key** — HTTP-referrer-restricted to the web domain, so maps
   fall back on mobile and localhost. Cloud Console fix. → "Blocked on you" §5.
6. **The old mobile Vercel project** names its Gemini key `GOOGLE_AI_API_KEY`;
   code reads `GOOGLE_GENERATIVE_AI_API_KEY`. Only matters if that project
   still serves `/m` after the merge. → "Blocked on you" §1.
7. ~~**Apply `scripts/sql/mcp-dcr.sql` to production**~~ — **DONE 2026-10-11**
   (Supabase migration `mcp_dcr`). Verified: the four columns exist, Swiggy's
   `registration_path` is `/auth/register` (client id registers on first
   connect), and neither `authenticated` nor `anon` can read `refresh_token`.
   **Allowlisting confirmed 2026-10-24**, and **Swiggy is LIVE** (PR #34
   merged, `mcp_swiggy` + `mcp_providers.swiggy` ON). Remaining: one real
   connect + test order with a real account.
   → "Swiggy-only launch, paywall off, PII masking".

**B. Code still to write**
8. **IAP / RevenueCat** — the one big unbuilt feature. `purchaseStoreProduct`
   in `lib/billing.ts` is a TODO and `@revenuecat/purchases-capacitor` is not
   installed, so mobile cannot sell anything (compliant: the paywall collapses
   to BYOK). Blocked on A4 + store products + a device.
9. ~~**`ai` v3→v7 SDK upgrade**~~ — **DONE**, shipped with Bo (#60, 2026-11-09).
10. **6a animated splash** — native-shell asset, needs A4. (3a–3d / 1i
   restaurant ordering are out of scope by the design file's own note.)

**C. Built, never proven for real**
11. **Admin console with a real admin** — **mostly DONE 2026-12-13**: all six
   screens and a user status change work live ("Since Bo shipped", item 5). Left:
   saving on Plans, Flags, MCP and Config, and the w12i "isn't an admin" card,
   which nobody has seen rendered. → "Phase 4 — WF12".
12. **A real account deletion** — never run end-to-end (guards, abort path and
   UI were verified without deleting anything). Do it once on a throwaway
   account, ideally with a Stripe test subscription. → "Phase 2 — WF11".
13. **Saving the data export on a phone** — uses the Web Share API with a
   download fallback; untested in the native WebView. → "Phase 3 — F10".
14. **`/m/settings/notifications` (7c) + the 7d prompt** — push, WhatsApp and
   test-send need a real session.
15. **`/m/log` on hardware** — permission, rear camera, EXIF, iOS autoplay. →
   the `/m/log` section (carries the `--experimental-https` recipe).
16. **Any real payment**, on any provider. Needs A1.
17. **Signed-in web screens** (chat, settings, home) — contrast verified by
   reading each ground in code, not by rendering. Needs a session.

**D. Decisions waiting on you**
- **Brand marks** — Zomato wordmark on the plum strip 2.44, WhatsApp glyph
  1.98, both themes. Brand-guideline territory, flagged not recoloured.
- **The split product name** — "meshi" vs "Crave & Create". → 10d write-up and
  `MOBILE_SETUP.md` §8.
- **Mobile delete confirmation** — typed DELETE today; F10 drew Google
  re-auth. Switch only once native sign-in is verified on a device (A3 + A4).
  → "Phase 3 — F10".
- ~~npm audit triage~~ — done in PR #63 (live). → "Dependency advisories".

**Closed since the last refresh — do not re-open**
- 2026-10-24: service-role client fixed to never carry the user session
  (PR #35) — unblocks Swiggy connect, admin APIs, account deletion, quotas.
- 2026-10-24 (branch `feat/swiggy-launch`): Swiggy-only partner set, paywall
  off behind flags, PII masked on screen, Swiggy agent aligned with the latest
  docs + required attribution, mobile OAuth return fixed. Spotify and Uber MCP
  evaluated and ruled out.
- Web first-run + Settings → Preferences (WF10); web account deletion + data
  export (WF11); mobile deletion + export (F10) — the App Store
  account-deletion requirement is now met in code.
- Admin console restyled to WF12 on real data; flag writes now audit-logged.
- Mobile preferences editor (`/m/settings/preferences`).
- Light burnt text: `--text-burnt` (light) is now burnt cut 75/25 with ink,
  `#A35315`, in both trees — 3.61 → 4.64 on peach (approved 2026-10-08).
- Contrast: landing forest bands (both themes), `.badge-burnt` (replaced by
  `.badge-brown` — do not use `.badge-burnt`), lime-ground text in dark,
  RestaurantView brand buttons, ApiKeyDialog, error pages.
- 7e link accounts, 7f BYOK key entry, the paywall BYOK dead end, `/m/chat` 429
  handling, `favoriteCuisines` in prompts, marketing-copy audit, the web
  redesign (w6a–w9e), Swiggy DCR + refresh tokens, `/api/places` removal.

## Where the work lives

**`main`.** The `merge/mobile-into-web` branch was merged via PR #33 on
2026-10-11 and the web project deploys production from `main`. New work: branch
from `main` (or commit straight to it for docs, when asked).

**Do not trust a SHA written in this file.** Two earlier versions of this
paragraph pinned one, both went stale within a few commits, and one of them
said "unpushed" long after the branch had been pushed — which cost a session
re-deriving the actual state. For the specifics, run:

```bash
git status -sb && git log --oneline -5 origin/main
```

**"Merged" is not "working."** Shipping put the code live; payments, Swiggy
and native builds still need the blockers in the index.

**HISTORICAL from here to the end of this section: #33 was merged 2026-10-11.**

**There IS an open PR, [#33](https://github.com/Voldy75/create-shop-crave/pull/33),
and it is now marked READY FOR REVIEW.** It was a draft for most of its life —
opening a non-draft PR implies the branch is mergeable, and Phase 5 is still
blocked on env vars — but it was moved out of draft on an explicit user
decision so review can proceed. **"Ready for review" is NOT "ready to merge."**
The hard blockers in "Blocked on you" are still open, and the PR body's *Before
this can merge* section still governs: do not actually MERGE to `main` until
those are cleared. (If you want it back in draft: `gh pr ready --undo 33`.)

**No reviewers are requested.** The repo is a personal account with one
collaborator (the author), so GitHub has nobody to request — a human review
needs a collaborator added first (`gh api -X PUT
repos/Voldy75/create-shop-crave/collaborators/<user> -f permission=push`, then
`gh pr edit 33 --add-reviewer <user>`). The automated paths used instead are
`/code-review ultra` (done — see below) and Vercel Agent (user will enable it
on the Vercel project; it posts to the PR once Code Review is on and has run
against the head SHA).

Its body is kept in step with this file — it also carries the dependency
posture, the design-fidelity findings, and a **Post-review fixes** section.
**If you change something material on this branch, update the PR description
too**; it is the only thing a reviewer reads, and it drifted out of date once
already.

**It is currently IN STEP** (brought up to date after the post-review fixes).
It carries the coverage audit and its results, the ten screens that closed
those gaps (incl. 7f), the three things deliberately not built and why, both
live bugs fixed alongside them, a 10f phase row naming what is still open, the
note that the new notifications screen was only ever verified signed-out, and
the Post-review-fixes section recording the ultra review's clean verdict plus
the three low-severity fixes. If you change something material, it drifts again
— it has done so twice already.

**An `ultra` code review has been run on this branch and came back clean** — no
high- or medium-severity correctness bug confirmed across the auth/quota
chokepoints, billing, MCP registry/oauth, native bridge/push, the admin routes,
the SQL RPCs, and the modified chat/agent routes. It flagged three
low-severity sharp edges, all fixed in `db572fd`: a client-supplied base64
cursor interpolated into a PostgREST `.or()` filter in `/api/admin/users` (now
validated to strict UUID + timestamp before it reaches the filter); a
listener leak in `registerNativePush` (handles now removed on settle); and an
unhandled FileReader rejection in `/m/log`'s `onPick` (now caught → `setError`).

**Commit counts — do not be surprised.** `git log main..HEAD` returns **~109**
commits and still climbing (it was ~88 before the web redesign + its
follow-ups: the w6a–w9e screens, the tastes/theme wiring, mobile 7e, and the
dark-mode fixes); do not treat any figure here as current, count it yourself. The itemized 14 below cover only through the merge
consolidation (`3910bc1`); everything after that is Phase 10 screen-by-screen
design work, then 10d/10e, then the dependency pass, then the artboard-coverage
pass (audit + nine screens, `2fd0ff8`), the `/m/log` camera-viewfinder fix
(`6ba913a`), the docs restructure (MOBILE_SETUP.md rewrite + the pending
index), then the mobile 7f BYOK key screen with the paywall/chat bug fixes
(`3709013`) on top of the `lib/byok` consolidation (`5a9c245`), and the three
post-review fixes (`db572fd`) — see the sections further down for that history
in detail, or `git log 3910bc1..HEAD --oneline` for the raw list. Of the original 35, only 14 were this work — the other ~21 were the
mobile repo's own history, which arrived with the merge and now lives in this
repo. That is the consolidation working as intended, not stray commits. The
original 14:

```
3910bc1 docs: bring handoff.md up to date across all phases
3472969 feat(design): rebuild Restaurants to the Flow 2 artboard
1affc5f feat(design): rebuild Home + Discover to the Flow 2 artboards
7cce503 feat(design): rebuild onboarding to the Flow 1 artboards
ade4ef6 feat(design): mobile tree onto meshi Kitchef — foundation + shell + home
2afa311 feat(design): vendor meshi Kitchef design system + mascots
9e0ad34 feat(native): pre-binary hardening — WebView OAuth, pinned alias, IAP
9984251 feat(mcp): provider registry — generalize the Swiggy integration
b171cf3 feat(admin): admin console API + UI, flags split, platform attribution
695b7b9 feat(auth): single auth chokepoint + DB-driven quota limits
4498bd5 chore(sql): capture 8 undocumented RPCs into source + harden execution
773b32a refactor(app): split into (web) and (mobile) root layouts
03174af Merge remote-tracking branch 'mobile/main'   ← brings the ~21
```

(`4498bd5` also exists on the local branch `chore/capture-rpcs-and-harden-db`;
it was cherry-picked here so source and DB stayed consistent. That branch is
redundant now.)

`npx tsc --noEmit`, `next build`, `eslint` and `npm run check:hex` are clean
(**77 routes** as of the w6a–w9e web redesign — `/home`, `/recipes`,
`/recipes/[slug]/cook`, `/dine-out` and `/dine-out/go/[id]` were added on top of
the 73 below; `/favorites` and `/settings/notifications` remain as redirects)
(**73 routes** — `/cart` was added during 10c, then `/m/plan/streak` and
`/m/settings/notifications` when the audit gaps were closed, then
`/m/settings/key` for the mobile 7f BYOK screen). Route counts quoted inside
the phase write-ups further down say 70 or 72 and are correct **as of those
phases** — they are historical verification records, not live claims. Do not
"fix" them.

**Database changes ARE already applied to production Supabase**
(`lxaaclelfhjmqrhdqzxp`) even though this branch is not merged. Schema and code
are therefore out of sync — the new tables exist and are simply unused by the
deployed app. Harmless today; worth remembering if anything else touches that
project before the merge.

## Phase status

| Phase | Status |
|---|---|
| 0 Pre-flight | done — both repos tagged `pre-merge`; Vercel env diffed |
| 1 native_push migration | **applied** to production |
| 2 capture undocumented RPCs | done — `scripts/sql/rpcs.sql` |
| 3 merge the two repos | done — one conflict (`handoff.md`) |
| 4 `(web)`/`(mobile)` root layouts | done |
| 5 production cutover | **NOT STARTED — blocked on env vars (see below)** |
| 6 auth chokepoint + runtime limits | done, applied |
| 7 admin console API + UI | done, applied |
| 8 MCP provider registry | done, applied |
| 9 native iOS/Android + IAP | code-level done. **BOTH platforms now build locally.** iOS runs as a DEV build in the Simulator (CocoaPods, `@capacitor/ios`, `ios/` generated, smoke-tested against `next dev`). Android's DEV **debug APK builds cleanly** (JDK 17+21, Android SDK, `@capacitor/android`, `android/` generated) — not yet run in an emulator/device. Both `ios/`/`android/` are git-ignored localhost throwaways. **Distributable builds are still blocked** on the alias pin + Apple/Play accounts; **IAP is still unbuilt**. See `MOBILE_SETUP.md` §4. |
| 10 meshi re-skin | **DONE — all of 10a–10e.** Mobile + web converted, mascot motion + brand assets shipped, `--cc-*` deleted (mechanical exit criterion verified zero), CI hex/rgba gate live. Real, tracked debt remains in screens with no artboard — see the 10e write-up below for exactly which. |
| 10f artboard coverage | **PARTIAL, and it is the honest successor to "10 DONE".** The code-by-code audit found the re-skin converted every ROUTE but left 12 of 37 artboard codes unbuilt. Nine are now closed (7a, 7b, 2a, 2b, 2c, 2d, 6b, 1l, 7c, 7d + the 7h fix), plus **7f** (BYOK key entry) built as mobile `/m/settings/key`. **Still open: 7e** (link accounts, web-only), **6a** (animated splash, needs the native shell), **3a–3d/1i** (out of scope by the design file's own note), **5a/7i** (dark mode). |

## Blocked on you — nothing proceeds past these

**1. Vercel env vars — read from the live projects, 2026-09-24.**
`vercel env ls` on both (the repo is now linked; `.vercel/` is gitignored).

**Web project `create-shop-crave` has 13 set:** Supabase ×3,
`GOOGLE_GENERATIVE_AI_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, VAPID ×3,
Twilio ×4, `CRON_SECRET`. **Mobile project** additionally has
`NEXT_PUBLIC_SITE_URL` and `SWIGGY_CLIENT_ID`, but its Gemini key is under the
OLD name `GOOGLE_AI_API_KEY` — current code reads
`GOOGLE_GENERATIVE_AI_API_KEY`, so if that project keeps serving `/m` after the
merge it has no Gemini key.

**The only true blockers are the five payment vars** — `RAZORPAY_KEY_ID`,
`RAZORPAY_KEY_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`STRIPE_PRO_PRICE_ID`. Without them checkout cannot run; nothing else breaks.

**Admins are set by role only.** `requireAdmin` (`lib/auth-guard.ts`) checks
`user_profiles.role = 'admin'`; the `ADMIN_EMAIL` variable is no longer read.
To add an admin, or if you are locked out:

```sql
update public.user_profiles
   set role = 'admin'
 where user_id = (select id from auth.users where email = 'you@example.com');
```

(You must have signed in once so the profile row exists; run it as service
role — `user_profiles` writes are service-role only.)

**Do NOT set `NEXT_PUBLIC_ADMIN_EMAIL`.** Nothing reads it any more (WF11
moved the Account screen's Admin link to the server's `isAdmin`), and
`NEXT_PUBLIC_*` values are compiled into the client bundle, so setting it would
only publish your email address. The real enforcement is the server:
`app/(web)/admin/layout.tsx` sends signed-out users home and shows signed-in
non-admins a 403 card, and every `/api/admin/*` route returns 403.

**Env changes need a redeploy** to take effect on Vercel, and `NEXT_PUBLIC_*`
ones are inlined at BUILD time.

`.env.local` still contains the placeholder `your-email@gmail.com` for both
admin vars, which is why admin never worked locally either — the same role seed
fixes local too, since local points at the same Supabase project.

**2. `NEXT_PUBLIC_SITE_URL` — insurance, not a blocker.** Single consumer:
`callbackUrlFor` in `lib/mcp/oauth.ts`, which falls back to the request host.
On `create-shop-crave.vercel.app` the fallback produces exactly the URI Swiggy
allowlisted, so Swiggy works with or without it. What it buys: production keeps
sending the registered string no matter which alias served the request, so a
future custom domain becomes a deliberate re-registration rather than a silent
breakage. Set it to `https://create-shop-crave.vercel.app`.
**It does not make preview deploys work** — with it the callback lands on
production where the preview's PKCE cookies are unreadable (state check fails);
without it Swiggy rejects the unlisted preview host. Swiggy OAuth is
production-only either way.
**`SWIGGY_CLIENT_ID` is NO LONGER REQUIRED** — Swiggy issues no client id and we
self-register via DCR (see "Swiggy MCP: Dynamic Client Registration" below). It
remains supported as an override if they ever do issue one.

**3. `com.cravecreate.app://auth/callback` must be added to Supabase → Auth →
URL Configuration.** Native sign-in cannot work without it (see Dead End 7).

**4. Native toolchain — the full ordered checklist now lives in
`MOBILE_SETUP.md`.** Go there rather than working from this paragraph; it
carries the sequencing, which matters. Summary only:

**Both platforms are now buildable locally.** iOS: CocoaPods (1.17.0),
`@capacitor/ios` (committed), `ios/` generated and **run as a DEV build in the
Simulator** against a local `next dev`. Android: **JDK 17 + JDK 21** (21 is
required — Capacitor 7 plugins declare a Java-21 toolchain), the **Android SDK**
at `~/Library/Android/sdk` (via `android-commandlinetools` + `sdkmanager`,
licenses accepted), `@capacitor/android` (**installed and committed**,
`^7.6.8`, matching `@capacitor/ios`), `android/` generated, and the **debug APK builds cleanly**
(`./gradlew assembleDebug`) — not yet run in an emulator/device. Both `ios/` and
`android/` are git-ignored throwaways baking in localhost dev URLs
(`http://localhost:3000/m` for iOS, `http://10.0.2.2:3000/m` for the Android
emulator) plus dev-only cleartext exceptions, so both **must be regenerated
against the pinned alias before any distributable build** (item 1).

**Two things that paragraph used to get wrong, and are worth carrying here:**

- **IAP is not built, not merely unconfigured.**
  `@revenuecat/purchases-capacitor` is NOT in the dependency tree.
  `purchaseStoreProduct` in `lib/billing.ts` is a `TODO` returning
  `"unavailable"`, and `restorePurchases` is a deliberate no-op. This is
  compliant rather than broken — `canPurchase` is false on native so the
  paywall collapses to BYOK — but the app cannot sell anything on mobile.
- **Pinning the Vercel alias must happen BEFORE `npx cap add`**, and it is the
  only genuinely irreversible item in the project. See `capacitor.config.ts`'s
  own header comment, and item 1 of `MOBILE_SETUP.md`.

The icon/splash step is unchanged: `npm run gen:resources` then
`npm run assets`. The second pulls `@capacitor/assets` via `npx` instead of it
being a devDependency — see "Dependency advisories" for why. Nothing to install
first; npx fetches it.

**Watch two side effects of `npm run assets`** (both seen this session, both to
be discarded — they are not wanted changes): it rewrites `public/manifest.json`
to point the PWA icons at broken `../icons/*.webp` paths (mistyped `image/png`,
resolving outside `public/`), and it dumps a stray `icons/` dir at the repo
ROOT (not `public/icons/`). `git checkout -- public/manifest.json` and remove
the root `icons/` after running it. (Separately, `next dev` re-injects an agent-
rules block into `CLAUDE.md` on every run — also revert unless adopting it.)

**5. Google Maps key is HTTP-referrer-restricted** to the web domain, so the
map falls back on mobile and on localhost. Google Cloud Console allowlist fix, not code.

## Dependency advisories

**Current state (2026-12-12). The rest of this section is HISTORICAL.**

- **PR #63** took `npm audit` from 32 affected packages to 2, both high:
  - `zod` 3.25.76: fixed only in 4.x. The app uses it to check AI replies, not
    user input. The upgrade may change the schemas sent to the model, so it
    needs its own PR.
  - `tar` 7.5.24 (dev only, via `@capacitor/cli`): fixed only in 8.x, which
    Capacitor 7's CLI does not accept. Goes away with a Capacitor major upgrade.
    It is not part of the deployed site.
- Of the eight criticals open on 2026-11-29, only the two Capacitor ones looked
  reachable, and only in native builds.
- **npm 10's `npm audit fix` / `npm update` crash on this lockfile**
  (`reading 'edgesOut'`). Use `npx npm@11 audit fix --package-lock-only
  --ignore-scripts` in a folder holding only the two package files, copy the
  lockfile back, then `npm ci`.
- Lint with `npx eslint app components lib proxy.ts` (17 known errors). `eslint .`
  crawls generated files under `.claude/worktrees` and takes many minutes.

`npm audit` went **43 → 14** and the only CRITICAL is cleared. What changed and
why is in the `chore(deps)` commit; the short version: **next 16.0.7 → 16.3.0**
(33 advisories on its own — middleware/proxy bypasses, SSRF in Server Actions
and rewrites, RSC cache poisoning, XSS, unauthenticated Server Function
disclosure), **react 19.2.0 → 19.2.8** (a patch, but it unblocked every
`audit fix`: `@ai-sdk/react`'s peer range has a gap at exactly 19.2.0, so
resolution was failing ERESOLVE), **sharp 0.34.5 → 0.35.3**, and
**`@capacitor/assets` removed**.

That last one is the interesting call. It is what carried the critical: it
bundles a stale `@capacitor/cli@5.7.8` with `tar@6.2.1`, plus
`@trapezedev/project → replace → minimatch@3.0.5` and its own
`sharp@0.32.6`. **None of those have an upstream fix — 3.0.5 IS the latest
release.** It is never imported by source; it is a one-shot CLI behind
`npm run assets`, which cannot run until `npx cap add ios/android` creates
native projects that do not exist. The script now calls it via `npx`, so the
native workflow is unchanged. **If you reinstate it as a dependency, the
critical comes back with it.**

Note the count mismatch: GitHub's Dependabot reported **118** alerts (46 high /
63 moderate / 9 low) against `main`, while `npm audit` here reports far fewer.
Two different things — Dependabot counts one alert per vulnerable *path* and is
looking at the unmerged `main` branch, npm audit dedupes by advisory on THIS
branch. Expect the Dependabot number to drop sharply, but not to match, once
this merges.

### The remaining 14 — deliberately not attempted (HISTORICAL: `ai` is on v7 since #60)

All fourteen have a single root: **`ai` is at v3.4.7 and the fix is v7** — four
majors. It is imported by six route files: `app/api/{chat,agent,coach,
ingredients}/route.ts`, `app/api/meals/analyze/route.ts` and
`lib/coach-insights.ts`, plus `@ai-sdk/react`'s `useChat` in the chat UI. A
v3→v7 jump changes the streaming API, the tool-calling contract and the
message format.

**This was left alone on purpose, and the reason is the risk profile, not the
effort:** there is no test suite, message-sending through `/api/chat` has never
been exercised end-to-end (it needs a real account — see the w3a notes), and
this branch carries 70+ unmerged commits. A blind four-major migration of the
core AI path, with no way to detect a regression, is a worse outcome than the
advisories.

**Their real-world exposure looks low**, which is why it can wait for a
deliberate pass rather than a rushed one — but "looks low" is not "patched":

- The two `high` items are `undici` and `nanoid`, both transitive through the
  SDK. Every high `undici` item is a **WebSocket client** issue
  (permessage-deflate decompression, `server_max_window_bits` validation,
  fragment-count bypass); `undici` is here as a fetch implementation and this
  app opens no undici WebSockets. The `nanoid` highs need a negative or zero
  `size`, which is SDK-internal and not attacker-reachable.
- The rest are moderate/low and all sit in the same SDK tree.

**Do it as its own piece of work**, with admin access and a real account
available so chat, the Swiggy agent, coach and photo analysis can each be
exercised after the upgrade.

## Bugs found and fixed (all were live)

- **The "service-role" client ran as the signed-in user (fixed 2026-10-24,
  PR #35, `9bdabc5`).** `createServiceClient()` in `lib/supabase/server.ts` was
  built with `@supabase/ssr`'s `createServerClient` plus the request cookies.
  With a signed-in session, supabase-js sent THAT user's access token, so
  every "service" query ran as `authenticated`, not `service_role`. Found when
  the first real Swiggy connect failed: Swiggy's OAuth and token exchange
  succeeded, then `persistConnection` hit "permission denied for table
  mcp_connections". The same fault affected every signed-in path using this
  client — the admin APIs (admin RPCs are revoked from `authenticated`),
  account deletion (`auth.admin.deleteUser` needs the service key), audit
  logging, the MCP token store, and quotas: logs just before the fix also
  show `is_pro_user` "permission denied" in `resolveLimits` and the pro check,
  so plan/limit resolution was failing for signed-in users. Fix: a plain
  `@supabase/supabase-js` client with the service key and no session
  handling. Verified read-only against production with the new client
  (select on `mcp_connections` incl. `refresh_token`, `auth.admin.listUsers`,
  `rpc admin_total_users` — all refused to `authenticated`); no production
  errors logged after the deploy. **Lesson: signed-out verification cannot
  catch this — every earlier check of these paths ran without a session.**

- **The chat daily limit never blocked anyone.** `check_and_increment_usage`
  capped `count` at the limit then tested `v_count <= p_limit`; once count
  sticks at the cap that is true forever. Verified against the live function:
  with limit 2, the third call returned `allowed: true`. Fixed by deciding on
  whether the increment actually happened. **Consequence: free users were
  effectively unlimited and are now genuinely capped at 2/day.** Raise it in
  `plans` / `app_config` without a deploy if that is too tight.
- **Paying users were still rate-limited.** `isProUser` was never consulted by
  any metered route. `resolveLimits` now derives the plan from an active
  subscription.
- **Unauthenticated PII disclosure.** The 7 `admin_*` RPCs and `is_pro_user`
  kept Postgres's default `PUBLIC EXECUTE`; all are `SECURITY DEFINER` and
  PostgREST exposes them at `/rest/v1/rpc/<name>` to any anon-key holder.
  `admin_top_users` joins `auth.users` and returns `email`. Revoked to
  `service_role`; `search_path` pinned on all 9 definer functions.
- **`GET /api/admin/flags` was unauthenticated and used the service client.**
  Split into a public anon-client `GET /api/flags` and an admin-only
  `/api/admin/flags`.
- **BYOK bypassed `restricted` status** on all five AI routes — a restricted
  user could paste their own key and keep generating, including placing real
  Swiggy orders. `denyIfRestricted()` now runs before the BYOK branch.
- **`/api/meals/analyze` with `kind:"dish"` was completely unmetered** — a
  server-paid LLM call with a user string in the prompt. Now charged to the
  chat bucket.
- **`user_profiles` leaked `status_reason`** (admin-only note) to the moderated
  user. RLS cannot restrict columns; column-level grants now do.
- **`swiggy_tokens` let a user read their own `access_token`** via PostgREST —
  XSS could exfiltrate a live ordering token. `mcp_connections` uses column
  grants so the token is unreadable.
- **Three App Store rejections in the paywall**: Razorpay on every platform,
  the literal string "finish on the web app for now" (anti-steering), and a
  Restore control with no handler.
- **`ThemeContext` hardcoded `"dark"`** while shared by both root layouts,
  which now have opposite defaults. It silently overrode mobile's light-first
  default. Now takes `defaultTheme`.

## The design re-skin (Phase 10) — read this before continuing

**An approach mistake was made and corrected. Do not repeat it.**

The first attempt applied the design SYSTEM (`meshi-b.css` tokens, type,
components) by recolouring the existing screens, without ever opening
`Meshi Redesign B -Montserrat-.dc.html`. Result: right palette, wrong layouts.

The mockup is **not a re-skin spec**. It is 43 artboards across 9 flows, ~35
unique screens against the app's 16 routes. Roughly 10 designed screens have no
implementation at all.

**Method that works:** read the artboard markup, then build the screen from it.
The file is 190KB — fetch it with `DesignSync.get_file` (project
`bdb767d1-b7ae-42ab-b6ce-30542fa2e99f`), write it to `/tmp`, and extract single
artboards with a script rather than loading it all into context.

### Screens rebuilt to artboards

**"16 of 16" is what this heading used to say, and that framing is the whole
reason the coverage gap went unnoticed for a phase** — it counted the app's
ROUTES against themselves, so it was trivially true and said nothing about
the 44 artboards. Read it as "every route that existed was converted", not
"the design is implemented". The code-by-code audit further down is the real
coverage picture.

| Flow | Screens |
|---|---|
| 1 Onboarding | welcome, location, diet, goal — plus **Meet Bo (7a), works-with-apps (7b), tastes (2b), calorie preview (2a), streak opt-in (2c), sign-in (2d), hand-off loader (6b)**, all added after the audit |
| 2 Home & discovery | Home, Discover (`/m/search`), Restaurants (incl. dine-in, 7h) |
| 3 Chat & recipes | chat, recipe |
| 4 Buy journey | buy, buy/platform, buy/confirmed |
| 6 Tracking | plan, plan/week, plan/diet-chart, **`/m/log`**, **`/m/plan/streak` (1l)** |
| 7 Saved & account | saved, profile, inbox, paywall |
| 9 Permissions | **`/m/settings/notifications` (7c)**, **bottom-up prompt (7d)** |

### Phase 10b (mobile) is COMPLETE

Every mobile ROUTE is built to its artboard — see the caveat above about what
that does and does not mean. The exit check:

```bash
grep -rn '#[0-9a-fA-F]\{3,8\}\|rgba(' "app/(mobile)" | grep -v 'mobile\.css'
```

returns exactly ONE line — `layout.tsx`'s `themeColor: "#FBF6E3"`, which is
Next metadata rather than CSS and cannot take a variable. Add it to DESIGN.md's
allowlist when the CI hex check lands.

They render and are navigable — tokens, fonts and layout are correct — but
carry white-on-dark treatments that read wrong on cream.

### Decisions taken during Flow 7 — and three live bugs it surfaced

**The paywall was making false claims.** All fixed, but understand why before
editing it:

- It **hardcoded `₹2,990` and `₹399`** while `plan_prices` says **₹749**. The
  screen advertised prices that do not exist. Prices now come from
  `fetchBillingOptions()` via `formatPrice`.
- `plan_prices` holds **one row per provider** (`₹749` razorpay / `$9` stripe
  for the same `pro` plan), so rendering every row showed two currencies side
  by side, both flagged "Best deal". Only `readyProviders[0]`'s rows are
  offers now.
- **Razorpay does not auto-renew.** `app/api/subscribe/razorpay/verify` grants
  exactly 31 days, one-time. The screen said "Cancel anytime · Auto-renews",
  which was simply untrue. The renewal note is derived from `interval` —
  `one_time` says so plainly.
- `startCheckout` was passed the literal `"pro"` for both tiers, so the user's
  plan choice never reached checkout.

**Artboard elements deliberately not built, because the feature does not exist:**

- Paywall's **"Start free week"** CTA and **"Rare mascots (yes, golden
  pineapple)"** bullet. There is no trial (checkout charges immediately) and
  mascot unlocks are still the open `.mascot-locked` question.
- Saved's **"Collections"** chip — no data model.
- Profile's **"recipes cooked"** and **"orders"** tiles — nothing tracks
  "cooked" and there is no order history table. Replaced with saved count and
  logging streak.
- Profile's **per-row unread dot** — `notification_log` has a delivery
  `status` but no read state, so a dot would be a fabricated unread count.
- Camera capture's **"Barcode"** mode and the live **"Detected: … 92%"** chip
  (see the `/m/log` note below).

**`chip-solid` was a dead class.** The inbox's selected filter used it; it is
defined nowhere, so the active filter looked identical to the others.
meshi-b's class is `chip-active`. Worth grepping for other invented class
names before trusting that a state "just doesn't show".

**Profile keeps Saved / Location / Swiggy entry points** even though artboard
1n has none — the tab bar has no Saved tab, so removing them orphans three
working routes.

### `/m/log` — camera meal logging (artboards 3e + 3f)

Previously deferred as "needs real backend work". It does not: `/api/meals/analyze`
is the same endpoint `components/planner/LogMealSheet.tsx` has been using on
web. One route, two phases.

- Web uses a real `getUserMedia` viewfinder; native uses the OS camera; both
  fall back to a file picker.
- **The viewfinder was COMPLETELY BROKEN and had been since it was written.
  Fixed — but understand the failure, because the shape of it recurs.** The
  `<video>` renders only when `liveCamera` is true, and the effect assigned
  `videoRef.current.srcObject` *before* calling `setLiveCamera(true)` — so the
  element did not exist yet and the ref was `null`. The assignment silently did
  nothing. Consequences, all of which fired on **every** device that granted
  permission:
  - the viewfinder was a black rectangle while the camera light was ON, because
    the stream was live and simply never attached to anything;
  - `video.videoWidth/Height` stayed 0, so the shutter's capture canvas was
    0×0, and **`canvas.toDataURL()` on a 0×0 canvas returns the 6-character
    string `data:,`** — which was POSTed to `/api/meals/analyze` as a photo,
    spending a quota-metered, server-paid model call on nothing.

  **Why no one caught it:** the preview browser always DENIES camera access, so
  every test run took the `catch` and landed on the file-picker fallback, which
  works fine. The success path had literally never executed. A denied
  permission was masking a total failure of the granted path.

  `srcObject` is now owned by a **callback ref** (`attachVideo`), which fires
  exactly when the node mounts, plus an explicit `play()` for iOS Safari — it
  does not reliably autostart a `srcObject` assigned post-mount even with
  `autoplay/muted/playsInline`. `shoot()` also refuses to send a frame when
  `videoWidth` is 0, and the shutter stays disabled until `loadedmetadata`.
- **The camera also never came back after a failed analysis.** `shoot()` calls
  `stopCamera()`, but the effect's deps are `[phase, mode]` and neither changes
  when analysis returns 401/quota/network — so the user was left on a dead
  viewfinder with no way back except toggling modes. `analyze()` now reports
  success and a `camNonce` dep forces a re-acquire on failure.
- **Verified with a synthetic `MediaStream`** (a real stream from
  `canvas.captureStream()`, so real tracks and real frames — only the source is
  fake). Before: `srcObject` absent, 0×0, `readyState` 0, capture `data:,`.
  After: stream attached, 640×480, `readyState` 4, playing, capture a real
  10.7KB JPEG; a failed analysis re-acquires the camera and leaves it live.
  **Still genuinely unverified on hardware** — real permission prompts, the
  rear-camera `facingMode` choice, orientation/EXIF, and iOS Safari's actual
  autoplay behaviour. See the real-device recipe under "What's actually next".
- **Manual mode is not in the artboards but is required.** `/api/meals/analyze`
  needs a session and is quota-metered, so without a no-AI path a signed-out
  user, or one over quota, could not log a meal at all.
- The Plan tab's old modal `LogSheet` was deleted rather than left as a second,
  divergent logging UI.

### The dark token pass DOES render

Previously "defined but never rendered". `crave_theme=dark` in localStorage
renders the whole mobile tree in dark; it looked correct on Saved and Profile
at a glance. It has still had no deliberate review — treat it as unverified,
not unbuilt.

### Decisions taken during Flow 4

- **The confirmed screen's stepper shows only `Placed`.** Artboard 4f draws
  `Shopping` as already in progress and calls itself a "real stepper", but
  nothing tracks order state — there is no order table and no platform reports
  progress back. Animating it would be telemetry theatre on the one screen
  where a user is actively waiting for information. `REACHED` is a single
  constant in the file: drive it from real data the day tracking exists and
  the visual is already correct.
- **`BuyList` (lib/mobile-handoff) is new and load-bearing.** The pre-check's
  deselection previously never left the screen — `/m/buy/platform` re-derived
  the list from the whole recipe, so skipping "butter" still put butter in the
  deeplink query and the estimate. If you touch either screen, keep the
  handoff intact or the pre-check becomes decorative again.
- **The Instamart card keeps an "or open Instamart yourself" deeplink** that
  artboard 4e does not have. Swiggy's MCP OAuth rejects our origin (Dead End
  1), so the agent path can fail for reasons the user cannot fix; without the
  fallback there is no way to reach Instamart at all.
- **Per-platform stock/price/ETA from the artboard is not built** — no
  platform exposes it to us. The only numbers shown are ones we computed.
- **`/m/buy` uses `height: 100dvh`, not `minHeight`.** With `minHeight` a long
  ingredient list grows the page and pushes the Continue bar — which carries
  the running total — below the fold. Same trap applies to any screen with a
  pinned CTA over a long list.

### Phase 10c (web) — what has landed, and the traps it hit

**The web artboards** are `Meshi Redesign - Web.dc.html` in the same Design
project. Nine boards: `wLa` full landing, `w1a` landing hero, `w1b` sign-in,
`w2a` home dashboard + shell, `w3a` Bo chat workspace, `w3b` recipe detail,
`w4a` cart, `w4b` tracker, `w5a` paywall. Extract them the same way as the
mobile ones — split on `<div class="dv-opt" id=`.

**`--cc-*` is now an ALIAS layer over `--m-*`, not a separate palette.**
Rewriting ~50 files at once would have been unreviewable, so every `--cc-*`
and shadcn token points at its meshi equivalent. Consequences to understand:

- The whole web tree changed palette in one edit, and each screen can now be
  restructured independently.
- **Dark mode came free and correct** — meshi-b defines `--m-*` light-first
  with a `[data-theme="dark"]` override, so the aliases track it. The web tree
  in dark renders `#241c10` on `#f4e8cf`, driven entirely by meshi.
- The old `[data-theme="light"]` token block and its rule overrides are
  DELETED. They repainted a dark-first system with literal hexes; light is now
  the base, so they either duplicated the base rule or actively fought it.
- These aliases are scaffolding. 10e deletes them.

**Traps hit, in order — do not rediscover:**

1. **Unlayered beats layered.** BOTH vendored stylesheets are unlayered, so
   ANY rule in `@layer utilities` loses to them regardless of specificity or
   source order. This has now bitten three times:
   - `.web-shell > .side { display: none }` lost to meshi-web's
     `.side { display: flex }` — the sidebar never hid.
   - `.band-deep .t-micro` lost to meshi-b's `.t-micro { color: ... }`, so an
     eyebrow on the plum band rendered ink-on-plum at 2.14:1 while carrying a
     perfectly good band-scoped text colour that never applied.

     A DOCS-LEVEL VERSION OF THE SAME TRAP: an earlier draft of this exact
     bullet quoted the literal Tailwind arbitrary-value syntax that used to be
     on that element. Tailwind's content scanner reads markdown too and
     doesn't know it was inside a backtick-quoted sentence describing a past
     bug — it compiled the quoted string into a real (and, the second time,
     build-breaking) utility rule. Two lessons, not one: quoting old
     class-shaped strings verbatim in prose can itself trigger the scanner,
     and the fix for that has to avoid the bracket-arbitrary-value shape
     entirely, not just alter what's inside the brackets — merely removing
     the leading `--` from a token name, which worked for the plain `--cc-*`
     mentions elsewhere in this file, was not enough here because the trigger
     was the surrounding
     Tailwind syntax, not the token name.
   - Chat's `.chat-input-bar { right: 336px }` and `.chat-rail`'s hide rule —
     same fix, same pattern, added straight to the unlayered block this time
     instead of losing an hour rediscovering the trap.
   meshi-b sets an explicit colour on `.t-micro/.t-cap/.t-body/.t-h1/.t-h2`.
   Any override of those, or of the shell, must sit OUTSIDE a layer — see the
   unlayered block at the bottom of `globals.css`.
2. **Turbopack serves a stale `globals.css` surprisingly often.** Three times
   now a compiled chunk kept an OLD value while other edits from the same file
   had compiled — `.glass-nav`, a whole new `.band-deep .t-micro` rule that
   was simply absent from the bundle, and chat's `.chat-input-bar { right }`
   reading `0px` instead of `336px` via `getComputedStyle` even after the
   source was correct. Every time a dev-server restart fixed it, and every
   time it looked exactly like a specificity bug. **Before debugging any CSS
   rule that seems not to apply, confirm it is in the served chunk:**

   ```bash
   curl -s http://localhost:3000/ | grep -oE '/_next/static/chunks/[^"]*\.css' | head -1
   ```
3. **`mm-bob` had no @keyframes rule anywhere in the web tree — Bo was
   static on every screen that used it, for three commits, and nothing in the
   verification process caught it.** meshi-b.css ships `mm-pop` and
   `mm-slideup` but not `mm-bob`/`mm-dot` — those exist only in the MOBILE
   tree's `mobile.css`, which `app/(web)` never imports. An `animation-name`
   pointing at an undefined keyframe is valid CSS that does nothing, silently
   — no console warning, no visual sign. Found only because the user asked
   where the how-it-works animations were, which prompted actually checking
   `document.styleSheets` for the keyframe rather than trusting that the
   `animation:` prop meant it worked. **If you port an artboard's `animation:`
   property, confirm the keyframe actually resolves in the target tree before
   moving on** — grep `mobile.css` isn't enough; check what the WEB tree
   loads.

   **This generalises beyond keyframes, and has now bitten twice.** The w5a
   paywall reached for `.on-plum` / `.on-plum-dim`, which are also mobile-only;
   unfixed, the pitch panel would have rendered chocolate ink on plum because
   meshi-b's `.t-body` sets an explicit colour and nothing overrode it. Same
   silence, same cause. **Any meshi class used on web needs checking against
   what `app/(web)/layout.tsx` actually imports** (`meshi-b.css`,
   `meshi-web.css`, `globals.css` — and NOT `m/mobile.css`). A quick check:

   ```bash
   grep -n '\.your-class' design/meshi-b.css design/meshi-web.css app/globals.css
   ```

4. **Forest bands work; the hero is not one of them.** `.section-dark` IS
   deep forest — wLa uses `--m-forest` full-bleed three times (stats strip,
   how-it-works, final CTA) plus `--m-plum` once. An earlier note here claimed
   the artboard had no dark band; that was wrong. What fails is putting a
   forest band behind the HERO, which holds the accent CTA and the accent
   headline word — both vanish. In wLa the hero is cream.
   To make a band work, **re-scope the tokens on it** rather than chasing
   rules: `.section-dark` redefines `--cc-text-*`/`--cc-accent` to their
   on-deep equivalents, the accent becomes LIME (forest is the band and cannot
   also be the accent), and cards on the band flip the scale back because a
   card is still a cream surface.
5. **Specificity: never flip band text with bare element selectors.**
   `.section-dark p` (0,1,1) outranks a Tailwind colour class (0,1,0), so a
   blanket `p, h1, h2, h3 { color: inherit }` turned every deliberately dark
   paragraph inside a card on the band cream-on-cream. Scope such overrides to
   utility classes.
6. **Breakpoints must match BottomNav.** The sidebar hides at `767.98px`
   because `components/BottomNav.tsx` uses Tailwind's `md:hidden` (768px). It
   was 900px first, which left 768–900 with no navigation at all. Verified at
   600 / 780 / 1280 — exactly one navigation at each.
7. **`app/global-not-found.tsx` needs `meshi-b.css` imported directly.** It
   renders outside both route groups and only had `globals.css`; with `--cc-*`
   reduced to aliases it rendered completely unstyled.
8. **The landing had 16 near-white text literals baked into Tailwind arbitrary
   values** — a `text-` colour utility per element, each holding a literal
   `rgba(250,249,247,0.68)`-shaped value. The light-first flip made them
   unreadable on cream. They are mapped onto the `--cc-*` text scale now, but
   the same pattern may lurk in other screens — grep before assuming a screen
   is theme-clean.
9. **The Browser-pane test harness has its own quirks — don't mistake them for
   code bugs, but don't dismiss real signals either.** All hit while verifying
   the landing and sign-in:
   - `scrollIntoView()` / hash-nav sometimes desyncs the harness's screenshot
     compositor — the page renders a blank flat colour even though JS reads
     correct layout and `opacity: 1`. `computer{action:"scroll_to", ref:...}`
     against an element ref from `read_page` was reliable every time raw
     coordinates or JS scrolling were not.
   - `read_console_messages` accumulates across the TAB's lifetime, not the
     current load — an old error (e.g. from a stale HMR cycle) keeps
     reappearing after a clean reload. A genuinely fresh `tabs_create` +
     `navigate` is the only reliable way to tell a live error from history.
   - Setting a controlled `<input>`'s `.value` via raw JS does not update
     React state — use `form_input` (dispatches real input events) for any
     field with an `onChange` handler, or the click on its submit button will
     see the old (empty) state.
   - The synthetic `computer{action:"hover"}` does not reliably register
     `:hover` (`element.matches(':hover')` stayed false at coordinates
     confirmed inside the element's bounding box) — hover-only CSS needs a
     real-cursor check outside this harness.

10. **"Converted to the artboard" did NOT mean "matches the artboard", and the
    verification method is what let that through.** Every 10c screen was
    checked by resolving tokens in the browser and measuring contrast — so
    colour was right everywhere — but **type WEIGHT and BUTTON CLASS were
    never compared against the source markup**, and both were wrong on the
    landing for the entire phase. The user caught it by eye, not the process.

    Two concrete faults, months old by the time they were found:
    - `.headline-hero` / `.headline-section` / `.headline-tile` were **600 and
      500** weight. Every display line in the web artboards is `font: 800`,
      and meshi-b's own scale agrees (`.t-d1`/`.t-d2` 800, `.t-h1`/`.t-h2`
      700, body 600). Those were General Sans values that the palette flip
      never revisited; at 600 Montserrat reads as semibold BODY, so every
      heading sat visibly light next to the design.
    - The landing's CTAs were the legacy `.btn-pill-*` — 400-weight, 17px,
      pressing with `scale()` — instead of meshi's `.pill-primary` /
      `.pill-secondary` / `.pill-lime` (+ `.pill-sm`), which are 700/16px,
      52px tall (38px sm), and press with the chunky `translateY` against a
      hard bottom shadow. Different height, weight AND motion.

    **When converting a screen, diff the artboard's literal declarations, not
    just its colours.** The design file spells them out: grepping an extracted
    artboard for the CSS `font:` shorthand gives you the whole weight/size
    inventory in one command, and the button classes are right there in the
    markup. (Written without a literal regex here on purpose — see the note
    about the content scanner in DESIGN.md.)

    Also worth knowing: tracking on display type is **px, not em**. wLa's hero
    is `-1.6px` at 56px; an em value re-tightens as a `clamp()` grows and
    starts colliding glyphs at the top of the range.

**Fabricated marketing content on the landing — RESOLVED.** The three
testimonials were invented quotes with invented names, made to look more
credible by the wLa conversion's carrot ratings and avatar discs. They are
**deleted**, replaced by an "at a glance" section in the reference layout
(centred headline, one wide photo, four fact cards) whose every value is
checkable in this repo: 6 platforms (`lib/deeplinks.ts`), 3 AI models
(`lib/providers.ts`), 2 countries, and the free tier's 2/day
(`plans.chat_daily_limit`). **The obvious version of that section is a scale
boast — users, orders, cities served — and that was deliberately not built:
this product has single-digit users and has never shipped a binary, so any
such number would be the same fiction the testimonials were.**

While there, the forest STATS band's claim of **"4 AI models … Gemini, GPT-4o,
Claude & Grok" was corrected to 3** — Grok is supported nowhere in the
codebase. The two remaining STATS values were audited later and BOTH were
false — see "Landing marketing claims" below.

**Sign-in has no dedicated route, and that is deliberate, not unfinished.**
Every "Sign in" trigger (nav, hero, both CTAs) opens the same modal on
`app/(web)/page.tsx`; unauthenticated visits to app routes redirect to `/`
(see `app/(web)/(app)/chat/page.tsx`'s `router.replace("/")`), never to a
`/signin` path. The w1b artboard draws sign-in as a full standalone page —
that became the modal's CARD content, not a new route. If a dedicated route
ever becomes worth building (deep-linkable, shareable), the card content in
`app/(web)/page.tsx`'s auth-modal block is already built to lift out wholesale.

**`OAuthProvider` is `"google" | "github"` only — Apple is not almost-there,
it is unsupported at the type level.** No Apple Services ID is configured in
Supabase either. The w1b artboard's "Continue with Apple" button is not
rendered anywhere. If Apple sign-in is ever wanted, it needs the type widened
in `lib/native-auth.ts`, a Supabase dashboard registration, AND — since native
sign-in already routes through the system browser — the same
`com.cravecreate.app://auth/callback` redirect entry blocker #3 above already
requires for Google.

**Magic-link email (`signInWithOtp`) is real, verified against the live
Supabase backend, but email DELIVERY is not verified.** Two addresses were
submitted through the actual form (an obviously-fake one, then one on the
reserved `.invalid` TLD) and both correctly surfaced Supabase's own validation
error — proving the call reaches Supabase and the response renders correctly.
What was deliberately NOT tested: sending to a real inbox, which would need
the project's email/SMTP configuration to actually be checked (same category
of gap as blocker 1's admin access — infrastructure, not code).

**`components/BottomNav.tsx` stays web-only, not deleted.** It is the
navigation below `md`, where the sidebar hides. The plan's "BottomNav becomes
mobile-only" meant it stops being shared with the `/m` tree, which it already
had.

### Designed screens with NO implementation (deferred by explicit decision)

Splash (animated Bo), Meet Bo intro, the mobile Buy 1 menu → 2 cart →
3 delivery → 4 tracking journey, notification bottom-up prompt, BYOK key
screen, dark-mode Home. The four-step ordering journey needs real backend
work, not just UI — there is no orders table and no platform reports state.

**This list was audited screen-by-screen against the design file and was
WRONG in both directions — read the audit section near the end of this file
before trusting any line of it.** Short version: it silently omitted four
boards that were never built and had no recorded reason (7a, 7b, 2c, 6b),
and it counts things as deferred that have since shipped.

Two entries left this list and the text above did not follow them, which is
worth stating so they are not "re-deferred" by a future reader:

- **camera capture and Bo's verdict (3e + 3f) ARE built** — `app/(mobile)/m/log`
  is one route with `phase: "capture" | "verdict"`. See the `/m/log` section
  above — including the `getUserMedia` viewfinder, which was found totally
  broken on the granted-permission path and fixed; only hardware-specific
  behaviour still needs a real-device pass.
- **A web cart exists** at `/cart` (artboard w4a) — but it is a shopping list
  with a subtotal and store hand-offs, NOT the mobile four-step journey and
  NOT a checkout. See the 10c entry for exactly what was and was not built.

### Decisions taken during Flow 3 — do not silently reverse

- **The recipe artboard's carrot rating was deliberately NOT built.**
  `RecipeData` has no rating field and nothing in the product collects one, so
  the artboard's "4.2 (154)" would be fabricated review data on a real screen.
  `components/mobile/CarrotRating` is built and used on Restaurants; wire it
  here the day ratings actually exist.
- **Artboard 7i (dark-mode dish detail) is deferred**, with the other dark-mode
  screens. The dark token pass still has never been rendered anywhere.
- **`lib/ingredient-mascot.ts`** maps an ingredient string to one of the 12
  produce mascots (Bo is never an ingredient). Keyword-first, then a
  deterministic hash — the hash matters, because a random pick would reshuffle
  the tile grid on every re-render.
- **The recipe servings toggle scales quantities AND per-row prices AND the
  total.** If you touch one, touch all three or the screen contradicts itself.
  Quantity scaling is anchored at the start of the string so "a pinch" and "to
  taste" pass through untouched.
- **Photo scrims live in `mobile.css`, not inline** (`.scrim-hero`,
  `.action-fade`, `.on-photo-soft`). DESIGN.md bans hex/rgba literals in
  `app/**` and `components/**` and does not allowlist photo overlays.
- **`react-hooks/set-state-in-effect` fires on recipe, chat, restaurants and
  both tracker screens alike.** It is the tree-wide pattern for reading the
  `sessionStorage` / `localStorage` handoff after mount — it cannot run during
  SSR. Pre-existing, not a regression.

### Decisions taken during Flow 6

- **`.row` + `.tint-*` needed a compound-selector override.** meshi-b declares
  the tints at line 72 and `.row` at line 144, and `.row` re-declares
  `background`. Same specificity, later wins — so `class="row tint-green"`,
  which the artboards use to mark today's row, rendered plain. Fixed in
  `mobile.css`, NOT in the vendored `design/meshi-b.css`, which must stay a
  faithful copy of the design source.
- **The Plan date strip is kept even though the artboard has no strip.** It is
  the only route to a past day. It parks scrolled to its end because
  `lastNDates` puts today last and today is the default selection.
- **Week bars scale to the goal, not to the tallest bar.** Bar height therefore
  means "how close to target"; scaling to the max would make every week look
  the same shape regardless of the goal.
- **The week average states how many days it covers.** "Avg 670 kcal" over a
  7-day chart with 3 days logged is a quietly misleading number.
- **The diet chart shows one row per day but keeps the per-meal data** behind a
  row expansion — the artboard's density without discarding real content.
- **Artboards 3e/3f (camera capture, Bo's verdict) remain deferred**, and
  **1l (streak & mascot unlocks) is blocked** on the `.mascot-locked`
  gamification question in the plan's open items. `loggingStreak` already
  exists and now feeds the Plan tab's flame chip, so 1l is mostly a
  product decision, not a data problem.

### Design system state

- `design/meshi-b.css` — shared tokens/components, consumed by both trees
- `design/meshi-web.css` — desktop shell layer, **imported by
  `app/(web)/layout.tsx`** (it landed with the 10c foundation)
- `design/meshi-motion.css` — mascot motion kit (10d), imported by BOTH root
  layouts. The only place `mm-*` keyframes should be added.
- `app/(mobile)/m/mobile.css` — mobile-only utilities meshi-b lacks
- `components/mascots/*` — 13 mascots + lookup map
- **BOTH trees are fully off `--cc-*`.** 10e deleted the alias layer; the
  mechanical exit criterion (`grep -rn -- '--cc-' app components`) returns
  zero. Do not reintroduce the prefix.
- **`--band-*` in `app/globals.css` is NOT leftover alias scaffolding.** It is
  a live, permanent mechanism: the landing's forest and plum bands re-scope
  text and accent by ancestor selector, because forest cannot be both the band
  and the accent on it. Deleting it makes the eyebrow and closing CTA
  invisible on two of the four band types.
- **Type weight and button class are the two things colour checks miss.**
  Display is 800 (meshi-b: `.t-d1`/`.t-d2` 800, `.t-h1`/`.t-h2` 700, body
  600); buttons are `.pill-primary` / `.pill-secondary` / `.pill-lime` with
  `.pill-sm` at 38px — never the legacy `.btn-pill-*`. See trap 10.

### Traps already hit — do not rediscover

- **`.row` means different things in the two systems.** Old stylesheet: flex
  utility (89 uses). meshi-b: padded list-row CARD. All 89 renamed to
  `.hstack`; `.row` is reserved for genuine list rows (the onboarding goal step
  is the one legitimate use). `mobile.css` deliberately does not define it.
- **Dropping `globals.css` from mobile also dropped Tailwind's preflight**, and
  meshi-b ships no reset. Everything measured content-box — the tab bar
  rendered 406px wide in a 390px viewport. `mobile.css` now carries a minimal
  reset.
- **meshi-b declares `.tabbar { position: absolute }`** — right for a
  fixed-height artboard, wrong for a scrolling app. Overridden to fixed.
- **`.win`, `.win-bar`, `.win-url`, `.win-body` are the mockup's FAKE BROWSER
  CHROME.** Never port them into `app/**`.
- **The Restaurants artboard's illustrated map is the same kind of stand-in.**
  Decision taken: keep the real Google Map, restyle it to the artboard palette,
  and take the pins/chips/detail-card from the design.
- **The tab bar is Home / Discover / Bo / Plan / Profile** — there is no Saved
  tab. Saved is reached from Profile.
- **Console errors after an HMR edit are frequently stale buffer entries.**
  `BoBowl is not defined` and `Heart is not defined` both appeared after their
  imports had landed. Verify in a fresh tab before chasing them.

## Architecture

```
app/
  (web)/       root layout #1 — Tailwind + globals.css, dark-first, BottomNav
  (mobile)/    root layout #2 — design/meshi-b.css + m/mobile.css, LIGHT-first,
               Montserrat via next/font, no globals.css
  api/         one copy of every route handler, outside both groups
design/        meshi-b.css, meshi-web.css
lib/           supabase, auth-guard, limits, audit, billing, mcp/*, native-*
components/    cc/ (legacy, web only), ui/, mobile/, mascots/, planner/
```

- `app/global-not-found.tsx` exists because multiple root layouts mean an
  unmatched URL has no layout to render in; without it Next falls back to its
  built-in 404.
- Both root layouts need `suppressHydrationWarning` — the anti-flash script
  rewrites `data-theme` before React hydrates.

## Key tables (all applied to production)

`plans`, `plan_prices`, `user_profiles`, `app_config`, `admin_audit_log`,
`mcp_providers`, `mcp_provider_servers`, `mcp_connections` — plus the
pre-existing `usage`, `usage_photo`, `pro_subscriptions`, `meal_logs`,
`nutrition_goals`, `notification_subscriptions`, `notification_log`,
`swiggy_tokens`, `feature_flags`.

`swiggy_tokens` is migrated into `mcp_connections` and no longer written —
drop it one release after this ships.

**Trap:** `create or replace function` RESETS a function's ACL to
`PUBLIC EXECUTE`. The `revoke`/`grant` block at the bottom of `rpcs.sql` and
`admin-console.sql` must always run last. Reordering silently reopens the PII
hole.

`app_config` and `admin_audit_log` have RLS enabled with ZERO policies. That is
deliberate: service-role only. The Supabase advisor reports them as INFO lints;
ignore those two.

## Swiggy MCP: Dynamic Client Registration (and refresh tokens)

Audited the implementation against the live Swiggy MCP developer docs
(2026-09-05). Endpoints, PKCE/S256, scopes, the three server paths
(`/food`, `/im`, `/dineout`), Streamable HTTP and the Bearer header all matched
EXACTLY — that part of Phase 8 was right. Two things did not.

**1. We required a client id Swiggy does not issue.** Their docs say verbatim:
"Your MCP client registers itself via Dynamic Client Registration — no client
identifier to apply for", and discovery advertises a `registration_endpoint`.
Our code read `SWIGGY_CLIENT_ID` from env and **503'd before ever contacting
Swiggy** when it was unset (`/auth/start`), while `activeProviders()` hid the
provider entirely. So the connect flow could not start in production, and the
cause looked like a config gap rather than a design mismatch.

Now implemented: `registerClient()` (RFC 7591) in `lib/mcp/oauth.ts`, and
`resolveClientId()` in the registry resolving **env override → cached
`mcp_providers.client_id` → fresh DCR (then cached)**. The env var still wins if
set, so nothing that relied on it breaks.

**MEASURED against the live server, not assumed:**
`POST https://mcp.swiggy.com/auth/register` → **201**, returning
`client_id: "swiggy-mcp"`, `token_endpoint_auth_method: "none"`, no
`client_secret`. Note the id is a **fixed shared value**, not per-client. It is
still not hardcoded — that value is Swiggy's to change, and a hardcoded copy
would fail silently the day it does.

**2. Refresh tokens ARE supported; the prose docs are stale.** The docs say
"refresh-token issuance is not wired in v1.0". The live discovery document
lists `refresh_token` in `grant_types_supported`, `/auth/register` echoes it
back as accepted, and the token endpoint's own error enumerates them:

```
grant_type=client_credentials -> "Supported grant types: authorization_code, refresh_token"
grant_type=refresh_token      -> 401 invalid_grant ("Refresh token invalid or expired")
```

That 401 — rather than `unsupported_grant_type` — is the proof the path exists.
Access tokens last 5 days, so without this every user redid phone+OTP weekly.
`mcp_connections.refresh_token` now stores it and `ensureFreshConnection()`
renews transparently, falling back to reconnect when there is no refresh token
or the provider refuses.

**Two traps worth carrying:**
- **`refresh_token` must never join the column grant allowlist.**
  `mcp_connections` protects `access_token` by an explicit column allowlist
  (see `mcp-registry.sql`). A refresh token is STRICTLY more dangerous — it
  does not expire in 5 days. `mcp-dcr.sql` adds a defensive `revoke` and says
  so; do not "tidy" it away.
- **`ensureFreshConnection` returns a 3-state result, deliberately.** An
  earlier draft returned `null` for both "never connected" and "expired", which
  told a first-time user their session had expired. The agent route needs the
  distinction for its copy.

**Still NOT verified, and it is the same wall as always:** no OAuth run has
completed end to end. That needs Swiggy to allowlist our redirect URI
(`https://create-shop-crave.vercel.app/api/swiggy/auth/callback` — in flight
with their team) plus a real session. What IS proven is everything up to the
authorize redirect: registration, grant support, and the token error contract.

**`scripts/sql/mcp-dcr.sql` is APPLIED to production** (2026-10-11, migration
`mcp_dcr`). Before that, `client_id` / `registration_path` / `refresh_token` did
not exist there and the code fell back to the env var.

## Removed: `/api/places` (2026-09-24)

Deleted. It was a public GET that returned **500 `{"error":"API Key missing"}`
on BOTH production deployments** — verified live, with a no-params control
returning 400 to prove the route ran and the 500 was specifically the absent
`GOOGLE_MAPS_API_KEY` (which is set on neither project). Unchanged since April
and identical on `main`, so this was long-standing, not a cutover regression.

**It had ZERO callers.** Restaurant search never used it: `/api/chat` returns a
`restaurantSuggestion`, `RestaurantView` renders it, and the map draws
client-side with `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, which IS set.

**Worth carrying as a method lesson:** the missing key was briefly written up
as a launch blocker on the strength of the route existing, before anything
checked who called it. An endpoint's existence says nothing about its use —
grep the callers before sizing the impact.

`GOOGLE_MAPS_API_KEY` is therefore NOT a launch blocker. Its only other reader
is `/api/admin/config`, which reports key presence as a health indicator, so
without it the admin console will show Maps as unconfigured. Cosmetic.

Route count is now **76**.

## Design coverage gaps + the gate's blind spot (2026-09-29)

Audited what exists as a SCREEN against what exists as a FLOW. No route-level
screen is missing from the design file (13 of 15 boards shipped, w7a/w7b
decided above). These are gaps of a different kind.

### The hex gate cannot see off-palette Tailwind classes

`npm run check:hex` catches hex and rgba **literals only**. A screen written
with utility CLASS NAMES — a white ground, generic greys, an indigo button —
is invisible to it, and CI stays green. That is how `app/(web)/error.tsx` and
`not-found.tsx` kept an **indigo** button through both the Midnight Kitchen era
AND the whole meshi conversion: indigo has never been in any palette this
project used. **Both are now converted** and measured in light and dark (404
numeral 7.55 light / 9.11 dark, body 5.13 / 7.47, buttons ≥ 4.95).

**When auditing a surface, grep for colour UTILITIES as well as hex.** The
sweep that found these:

```bash
grep -rnoE '\b(bg|text|border)-(white|black|indigo|gray|slate|zinc|neutral|blue|purple)(-[0-9]{2,3})?\b' app components | grep '\.tsx:'
```

**`components/ApiKeyDialog.tsx` is now converted** (2026-09-29) — it was the
last user-facing pre-meshi screen, ~30 off-palette classes. Measured in both
themes: 19 elements, zero failures. Two traps it surfaced:
- **A cross-tree class was nearly used.** The mobile twin marks the chosen
  provider with `.offer-selected`, defined ONLY in `m/mobile.css`. On web that
  styles nothing, silently — the `chip-solid` bug again. The selected state is
  an inset ring in `--figure-accent` instead (forest light / lime dark, so it
  clears 3:1 either way).
- **meshi-b's `.input` styles only the WRAPPER.** There is no rule for a nested
  `<input>`, so the element keeps its own background and border and draws a box
  inside the pill. The mobile screen sets those explicitly; this one now does
  too. Do not assume a reset.

**`--text-red` was systemically under-contrast in LIGHT, and is fixed.** Raw
`--m-red` as TEXT measured 4.24 on the card, 3.99 on cream, 3.66 on cream-2 and
~3.6 on its own error tint — under AA on every light ground it is actually used
on (error banners, sign-out, failed saves, the BYOK error). The light value is
now `--m-red` 70% mixed with `--m-ink`: 5.84 / 5.50 / 5.04 / 4.97. Red GROUNDS
and borders still use raw `--m-red`; this is the text value only, in both
trees. `components/RestaurantView.tsx`'s hits were partner brand buttons, assumed
"legitimate white on brand grounds". **Measured 2026-09-29, and that assumption
was wrong in a way reading the classes could never reveal: the white NEVER
APPLIED.** meshi-b.css line 62 sets `a { color: var(--m-forest) }` UNLAYERED,
which beats a `text-white` utility inside `@layer` whatever the specificity —
Trap 1 again, after `.side`, `.t-micro` and `.chat-input-bar`. Every one of
these rendered forest-on-brand: Directions **1.56 light / 1.00 dark**
(invisible), Ola 2.54/1.63, Zomato 2.15/1.38, Swiggy 2.83/1.82, Uber 2.57/3.99
— all against 4.5 for their 12px/600 labels, on a screen that renders inline in
web chat.

**Fixed:** one measured `BRAND` map in that file, ink set INLINE (which is what
actually defeats an unlayered rule — do not fight it with another class), and
the grounds moved to the partners' REAL colours, since the Tailwind palette
approximations disagreed with the same brands in meshi-app.css and the landing.
Ink is deliberately NOT uniform: white on Maps blue 4.51 and Uber 17.4,
near-black on Ola 5.84, Swiggy 7.77, Zomato 4.59. Identical in both themes,
because both sides are fixed brand values. Hover moved to `.brand-pill` in
globals.css (a brightness filter) since inline ink cannot use hover utilities.

**An eighth control was found while fixing:** the "Order via agent" `<button>`
— not an `<a>`, so its white DID apply, giving white on Swiggy orange at 2.55.
Same near-black now. Seven of the eight were measured in the browser; the agent
button needs a location in context to render, so its pairing is verified by
construction (it reads the same BRAND entry as the measured Swiggy pills).

**`app/(web)/not-found.tsx` is currently unreachable**, which is worth knowing
before someone "tests" it: nothing in the web tree calls `notFound()` (the cook
route renders its own inline not-found), and an unmatched top-level URL has no
route group so it hits `app/global-not-found.tsx` instead. It was verified via
temporary, never-committed scratch routes that raise `notFound()` and throw;
`find app -ipath "*scratch*"` confirms none remain.

### Flows that exist on mobile but NOT on web

**Both gaps below are CLOSED (WF10 / WF11 / F10, 2026-10-03) — kept for the
reasoning.**

- **Onboarding / preferences.** Mobile collects location, diet, tastes, goal,
  calories and a streak opt-in across 10 steps. Web has a sign-in modal and
  nothing else. Consequence, verified: `favoriteCuisines` is READ in four web
  files (chat, planner, arena) and WRITTEN in none, diet preferences are
  settable only from the pre-auth landing chips, and weight goal is
  unreachable. All three feed the AI prompts, so web-only users get worse
  results with no way to fix it. Settings has three tabs — Account,
  Connections, Notifications — and no Preferences.

### Missing from BOTH trees

- **Account deletion and data export.** Zero matches anywhere. The App Store
  requires account deletion for apps offering account creation, so this blocks
  the iOS submission, and it is the most destructive flow in the product.

### Briefs are written

`design/BRIEFS.md` holds paste-ready Claude Design briefs for the three
(web onboarding/preferences, account deletion + export, admin console), each
self-contained because Claude Design cannot see this repo, and each carrying
the honest-data rule that every earlier board broke.

## WF10–WF12 + F10: the boards built from design/BRIEFS.md (2026-10-03)

The three briefs in `design/BRIEFS.md` came back from Claude Design as WF10
(web first-run + Preferences), WF11 (web deletion + export), WF12 (admin) and
mobile F10 (deletion + export). 26 artboards. Decisions taken BEFORE building,
because the boards drew things with nothing behind them (user's choices):

- **Data export is generated on request**, not a background job. The boards
  say "leave and come back — it'll be here when ready", which implies a
  persisted job + file storage. The data is small, so one request builds the
  file; that copy is not used, because it would be false.
- **Location is browser-only.** The boards show a city name ("Powai, Mumbai")
  and a "Type a city" field. Location is raw lat/lng and nothing geocodes (the
  server Maps key is not set), so neither is drawn.
- **Mobile deletion confirms by typing DELETE**, like web, not by Google
  re-auth as F10 draws. Native Google sign-in has never run end-to-end (the
  Supabase redirect URL is still a pending blocker), so re-auth would have made
  deletion the least-tested path in the app. Switch once native OAuth is
  verified on a device.

### Phase 1 — WF10, shipped

- **`/welcome`** (`app/(web)/welcome`, outside `(app)` because the board has no
  sidebar): three steps, each skippable, "Skip to app" always visible, choices
  save as you tap. "Skip this step" and "Nothing applies" are recorded
  differently — skipping marks the rail and step 2 then says nothing will be
  filtered. Gate: the landing sends a signed-in user here once, only if this
  device has no diet/tastes and has not finished it (`needsWebFirstRun`).
- **Settings → Preferences** tab, the same four cards (literally the same
  components in `components/web/PreferenceControls.tsx`).
- **Storage did not change** — `lib/preferences.ts` wraps it: diets lowercase
  in `dietaryPreferences`, allergies as `avoid <x>` tags in the same strict
  array (the mobile encoding), tastes in `favoriteCuisines`.
- **Never drops what it doesn't render.** Mobile onboarding uses different
  lists (Pescatarian, Low-carb; dish "tastes" like Ramen; Cilantro, Olives).
  Those show as extra selected chips and survive every save — verified by
  seeding mobile values and editing around them.
- **The weight goal now reaches Bo.** The board's line "a goal changes how Bo
  balances portions" was FALSE: `/api/chat` never read the goal; only the
  planner's Coach saw calorie targets. Added `goalLine` beside `tastesLine` in
  `lib/taste-prompt.ts` — a soft signal that spends its words on what the model
  must NOT do (no refusing, no calorie warnings, no mentioning it). The goal has
  its own key `crave_weightGoal` because NutritionGoals requires a calorie
  target that `defaultGoalsFromProfile` cannot compute without age/height/
  weight. Reads fall back to the planner's goal; an explicit "none" beats that.
- **Colour deviations from the board:** the board paints the allergy card with
  light-only pinks; on the dark ground that is a bright slab, so it is red mixed
  into the theme's own card. The current-step disc was 18% white (3.52:1 in
  dark) and is now solid forest-2. Selected taste chips joined the dark
  lime-ground fix in `meshi-a11y.css`.
- Verified behind a temporary TEMP-VERIFY auth bypass (grep confirms none
  left): all three steps + Preferences, both themes, zero contrast failures.

### Phase 2 — WF11 web deletion + export, shipped

**Backend** (`lib/account.ts`, `app/api/account/{,delete,export}`):
- Deletion relies on every user table referencing `auth.users` ON DELETE
  CASCADE (verified: ten references) — removing the auth user removes every
  server row in one go. No user files exist in Supabase Storage.
- **STRIPE IS RECURRING, AND THAT IS A BILLING HAZARD.** Stripe checkout uses
  `mode: "subscription"` (monthly), while Razorpay is a one-time 31-day pass.
  Deleting an account with a live Stripe subscription would keep charging the
  card with nothing left to cancel it from. So deletion cancels Stripe FIRST
  and ABORTS ENTIRELY (502, nothing deleted) if that fails. Never reorder it or
  make it best-effort. The board's "a one-time purchase, doesn't renew" copy is
  only true for Razorpay; the screens now branch on provider.
- `/api/account/delete` requires JSON (blocks a cross-site `<form>` POST),
  `confirm === "DELETE"` server-side, and an explicit pass acknowledgement
  (409 otherwise). Not gated on `restricted` — deletion and export are rights.
- `/api/account/export` builds one ZIP (fflate) in the request: server rows +
  this browser's localStorage sent by the client. NEVER exports OAuth tokens,
  push keys, notification payloads, admin moderation fields, or the BYOK key.

**Device-local data.** Saved recipes, meal plan, diet/tastes/goal, Bo threads
and grocery history live in the browser. The client wipes every `crave_*` AND
`meshi_*` key (both storages) except `crave_theme`. **Two prefixes** — Bo's
conversation history is `meshi_conversations`; a `crave_*`-only wipe would
have left the user's own chat history behind. Other devices keep their copy,
and the confirm screen and landing say so.

**Screens:** Account tab (w11a + w11f inline), blocked (w11b, per provider),
confirm with typed DELETE (w11c), full-screen progress (w11d), signed-out
`/account-deleted` (w11e). Progress rows tick when their REAL phase finishes
(server request → local wipe → sign-out), not on a timer.
- Sign out is now a NEUTRAL row (it was red, which blurred which action is
  dangerous) and stays, because the sidebar menu holding it is hidden <768px.
- Admin entry comes from the server (`isAdmin`), no longer from
  NEXT_PUBLIC_ADMIN_EMAIL.
- Delete button: board's white-on-red is 4.32:1; fixed `#BD4032` is 5.33.
- Checkbox / radio outlines raised from the board's 30–35% ink (1.78–1.98:1)
  to 60% (3.68 light / 5.12 dark) — WCAG 1.4.11.

**Verified without deleting anything.** Guards against the live endpoints
(text/plain → 415, no session → 401); the abort path via a fake user (only the
billing step runs); the export ZIP unpacked and checked (11 files, CSV
escaping, no secrets). UI flows driven with a browser-side `fetch` intercept, so
no deletion code was modified for testing: Razorpay + Stripe blocked copy, exact
DELETE arming, the full success path (all keys wiped but `crave_theme`), and the
billing-abort path (nothing wiped). Contrast clean in both themes. **A real
deletion has never run** — it needs a real session and a throwaway account.

**npm audit drifted 14 → 34 advisories** since September, all on existing
dependencies (fflate, the one addition, has no deps and is not flagged). The
"remaining 14" section above is stale; re-triage before launch.

### Phase 3 — F10 mobile deletion + export, shipped

Same backend, and the same client helper — `lib/account-client.ts` now owns
the "what goes" list (`buildDeletionRows`), the three-phase run
(`runDeletion`) and the error copy, and BOTH web and mobile render from it, so
the platforms cannot describe or perform a deletion differently.

Screens: Profile → **Account** row → `/m/settings/account` (10a) with 10b's
blocked step as a bottom sheet; `/m/settings/account/delete` (10c confirm,
10d progress); `/m/settings/data` (10f); `/m/account-deleted` (10e).

**Deviations from the board, all deliberate:**
- Confirmation is typed DELETE, not Google re-auth (decided 2026-10-03 —
  native OAuth has never run end-to-end). Switch once it is verified.
- 10a's "Preferences" row: originally not built (no mobile editor existed).
  **Closed 2026-10-08:** `/m/settings/preferences` edits diet, hard no's,
  cravings, goal and location, saving as you tap. It is reached from 10a's row
  on Account AND a Profile-tab row. Preferences are on-device, so the editor
  needs no account. The Profile "Set location" chip goes there now; it used to
  re-run all of onboarding. It uses the same `lib/preferences.ts` model as web.
  The chips are onboarding's own lists, now exported from there as `MOBILE_*`,
  so onboarding and the editor can't drift. Values set elsewhere (web
  cuisines, typed-in hard no's) show as extra picked chips and survive every
  save. Verified: extras kept through edits; "avoid" tags added/removed;
  goal clear writes `"none"`; contrast in both themes; no overflow at 375px.
  There's no board for this screen; it's composed from onboarding's chips and
  goal rows.
- 10e's "Sign in with Google" genuinely signs in (`GoogleSignInButton`, the
  same call onboarding makes). Linking to /m/onboarding would have dropped the
  user at step one under a sign-in label; adding a step deep-link would have
  forced onboarding behind Suspense and blanked its first paint for everyone.
- 10f's "you can close this screen, it'll be here" is not used (generated on
  request, as on web).

**Saving the export on native is UNVERIFIED.** A normal download does nothing
inside the WebView and `@capacitor/filesystem` is not installed, so the screen
uses the Web Share API with a File where the WebView supports it (iOS: the
sheet with Save to Files), falling back to a plain download. Needs a device.

**Cross-tree catches while building** (the documented trap, three times):
F10's classes had to be restated in `m/mobile.css` because `meshi-app.css`
is web-only; `bk-pop`/`din-up` are web-only so the mobile tick has its own
`dl-pop`; and `sr-only` is a Tailwind utility the mobile tree does not load —
without the rule now in `mobile.css`, every progress row would have shown
"— in progress" on screen.

Verified with a temporary bypass on the three guarded screens plus a
browser-side fetch intercept (none left): Razorpay + Stripe sheets, the ack
carried through (`?ack=1` → `acknowledgePass: true`), exact DELETE arming, the
success path (only `crave_theme` survives), the abort path (local data
untouched), export states, contrast both themes. The mobile avatar was 18px
(3.61:1 needs large text) and is now 19px/800 like web.

### Phase 4 — WF12 admin console, shipped

All six screens (w12a–f) plus loading (w12g), empty (w12h) and permission
denied (w12i) are restyled to the board. Each screen keeps its existing
fetch/mutation logic. The `adm-*` CSS (was `ad-*`, which ad blockers hide) is vendored into `design/meshi-app.css`
with tokens instead of the board's light-only literals, and `@keyframes ad-sh`
came with it. Shell: `app/(web)/admin/admin-shell.tsx` (side nav, top bar,
loading/error/denied helpers); `admin-nav.tsx` and `plans/price-editor.tsx` are
deleted.

**Bound to real data, not the board's numbers:**
- Dashboard: `/api/admin/stats` now returns `paidByProvider`, `proPrices`
  (active web `plan_prices` for `pro`) and `usersByPlatform`
  (`first_seen_platform`), and zero-fills the 14-day series. "Est. MRR" is
  each provider's count × its own price in its own currency. The old tile was
  `proCount × $9` shown in rupees at a hardcoded rate of 84; the board's ₹299
  is not our price either. Yearly prices are spread over 12 months.
- "Daily actives / Signed in today" is labelled **"Chatted with Bo · Today"**:
  `admin_dau` counts users with a usage row, not sign-ins.
- AI requests tile shows today + this week. There is no "cap", because no
  global cap exists.
- Env pill comes from `VERCEL_ENV` (PRODUCTION / PREVIEW / LOCAL), not a
  hardcoded PRODUCTION.
- Flags, plans, providers and config keys are whatever is in the DB. None of
  the board's example keys are used.

**Board → build deviations:**
- w12b drawer: the **admin note is NOT built** (no column for it). The
  restrict/ban reason (`status_reason`, required) is the recorded "why".
- w12b drawer: **"Admin actions" is real.** The new
  `GET /api/admin/users/[id]` reads `admin_audit_log` for the user, plus the
  sign-in provider.
- w12b drawer: Plan, Role and Ban are kept although not drawn, because they
  are the only place to change those.
- w12b users list: search is by email only (the API filters email).
  "Banned" is a filter too. Paging is cursor "Load more", not numbered pages.
- w12c Plans: prices are typed in major units (749, not 74900) and saved
  together. "Add price" (provider/platform/billing) is kept.
- w12d Flags: the switch never flips optimistically. A failed save marks the
  row and raises the toast with Retry.
- w12e MCP: the "Client ID env var" column became **"Client"**, because Swiggy
  uses DCR and has no env var. It shows Set / Registered (DCR) / Registers on
  first connect / Not needed / Missing. A provider with no way to get a client
  can't be switched on.
- w12e MCP: **"Add provider" is NOT built** (no create API; providers are
  seeded by `scripts/sql/mcp-registry.sql`). The endpoint editor and server
  list stay under "Edit" on each row. Removing a server now asks to confirm.
- w12f Config: the board's six limit keys don't exist. Editable:
  `rate_limits.default` chat/photo. `limits.fail_mode` is read-only (nothing
  reads it). Checkout providers per platform is kept. Health lists the env vars
  the server actually checks.
- w12i: a signed-in non-admin now sees "This account isn't an admin" (nav
  hidden) instead of a silent redirect. Signed-out users still go to `/`.

**A11y deviations:** input/switch boundaries are at 60% ink (the board's ~20%
fails WCAG 1.4.11): 3.68:1 light / 5.11:1 dark. In dark, brown-on-amber at
the board's tint measured 4.42:1, so `.ad-warn` / `.is-warn` use a lighter
dark-only tint.

**Verified:** all six screens via a temporary layout bypass and a browser
fetch intercept (removed; grep finds 0). Text and icon contrast was scanned
in both themes with the drawer, MCP editor, failed-flag toast and a dirty
config row open: all pass. There is no horizontal scroll at 375px. Signed-out
`/admin` → 307 to `/`; the new API → 401. **Not visually verified:** the
w12i denied card. It uses the same classes, but rendering it needs a
signed-in non-admin.

**Audit gap closed:** `/api/admin/flags` PATCH/POST now write
`admin_audit_log` rows (`flag.update` with before/after, `flag.create`).

## Swiggy-only launch, paywall off, PII masking (2026-10-24, branch `feat/swiggy-launch`)

**Decisions (user, 2026-10-24):**
- **Swiggy only.** Food delivery = Swiggy, groceries = Swiggy Instamart, dining in
  = Swiggy Dineout. Zomato, Blinkit and Instacart are OFF. Uber and Ola stay.
- **Paywall off, limits kept.** Every upgrade / buy-a-pass surface is hidden;
  free users keep 2 Bo chats + 3 photo scans a day. At the cap the dialog says
  so ("Bo is back at <local time of next UTC midnight>") and offers only BYOK.
- **PII masked on screen.** Emails and names show as `v•••@gmail.com` /
  `V••• P•••` in the admin console and wherever someone could see another
  person's details; the signed-in user's own email is masked too. Display
  only — search, sign-in, export and APIs still use real values.

**How the switch-off works — flags, not deletion (`lib/partners.ts`).**
`partner_zomato`, `partner_blinkit`, `partner_instacart` (new) and `pro_upgrade`
(existing) gate every surface. Admin → Flags turns any of them back on with no
deploy. Fail closed: a flag missing or not yet loaded reads as off. Surfaces
filter at render time, so recipes saved with Blinkit links respect the switch
too. Server side, `lib/feature-flags-server.ts` (60s cache) makes the chat
prompt, `/api/billing/options` and both `/api/subscribe/*` routes obey the same
switches. **Production flags were set on 2026-10-24** (three partner flags
inserted OFF, `pro_upgrade` OFF) — harmless for the code on `main`, which reads
none of them; they take effect when this branch ships.
Surfaces covered: RecipeView, /cart, /planner, chat store hand-offs, the
chat's Go Pro card, UpgradeDialog, Settings → Account, mobile /m/buy/platform,
/m/restaurants, /m/paywall (forwards to /m/settings/key), Profile + Account
plan rows, onboarding partners, both Connections screens, web /dine-out,
RestaurantView, the landing page, and the chat system prompt.

**Swiggy MCP — re-checked against https://mcp.swiggy.com/builders/docs/:**
- **Our production redirect URI IS allowlisted** — measured via Swiggy's own
  `GET /auth/check-redirect-uri` (what their login page calls): our callback →
  `whitelisted: true`; an unknown URL → `false`. Endpoints (`/food`, `/im`,
  `/dineout`), OAuth 2.1 + PKCE + DCR, scopes and the refresh grant all match.
- Agent fixes: the ₹1000 cap now applies to **Food only** (the docs list it for
  Food; the code also capped Instamart); "COD only" replaced by Swiggy's
  **headless payment flow** (`get_payment_options` → place with Cash/UPI →
  share `data.bridgeUrl` → `check_payment_status` once per user turn →
  `confirm_order`); auth failures now also match JSON-RPC `-32001` and `419`,
  rate limits `429`/`-32000`; `cancel_booking` needs confirmation; the "not
  connected" message points at Settings → Connections.
- **Required attribution** ("Powered by Swiggy / Instamart / Dineout" + the
  square logo, `components/SwiggyAttribution.tsx`, logos loaded from Swiggy's
  brand-asset URLs): under every agent reply, per service actually used
  (from `message.toolInvocations`), and on both Instamart order entry points.
  Measured 12.1:1 light / 11.4:1 dark at Swiggy's compact minimum.
  **Gap:** threads restored from history drop `toolInvocations`, so restored
  agent replies show no badge.
- **Mobile OAuth return fixed:** the callback always redirected to the web
  settings page, so connecting from `/m/settings/connections` dropped mobile
  users into the web UI. `/auth/start` now stamps a `swiggy_return` cookie
  (only `mobile`/`web` ever written; anything else falls back to web — no
  open redirect) and mobile lands back on its Connections screen with the
  outcome shown.
- **Dining in = Dineout.** Dineout has no search URL to pre-fill and its
  per-restaurant pages need Swiggy's own ids, so the link opens the Dineout
  listing ("Find a table on Dineout") and "Ask Bo to book" hands the
  restaurant to the agent (Dineout MCP: search → slots → `book_table`).
- **Uber link** now always carries the destination: `pickup=my_location`
  when we don't have the user's location (the Uber app uses GPS), plus
  `dropoff[formatted_address]` (skipped when the "area" is really a distance).

**Spotify — "Cook with a soundtrack" link (built 2026-10-24, user chose the
link option):** `components/SpotifyNudge.tsx` in the web cooking view
(`/recipes/[slug]/cook`, rail) and the mobile recipe Steps. A plain link to a
Spotify playlist search (`buildSpotifyCookingLink` in `lib/deeplinks.ts`), with
a mood guessed from the dish name (`cookingMood`: Bollywood / Italian dinner /
Latin / Lo-fi / Cooking). No Spotify account connection and no Spotify logo —
the name appears as text only, so no brand assets are used. Behind the new
`partner_spotify` flag, **ON in production** (inserted 2026-10-24). Also
evaluated and ruled out: `backstage.spotify.com`'s MCP is Spotify Portal for
Backstage — a developer-portal product (software catalog, Soundcheck,
Scaffolder) on your own Portal instance, with no music access at all.

**Spotify / Uber MCP — evaluated, NOT usable by us (2026-10-24):**
- No Spotify integration exists in this codebase.
- Spotify's MCP (`mcp-gateway-external-pilot.spotify.net`) is an official
  *pilot* connector listed for Claude; no Dynamic Client Registration, so only
  clients Spotify approves can use it.
- Uber's MCP (`mcp.uber.com/claude/rides-3p/mcp`) refuses unauthenticated
  calls (403), needs a partner-only `3p.rides.mcp` scope, has no DCR, and is
  US-only, estimates-only (booking hands off to the Uber app).

**Uber Ride Request — re-checked on developer.uber.com, 2026-10-31.** Bo keeps
to a hand-off link (`meshi_ride__show_ride`): the user confirms and pays in Uber.
- **Access:** the docs say "Access to this API endpoint requires approval from
  Uber" and point to a Business Development representative; `request` is a
  privileged scope limited to the app's own developers until Uber grants Full
  Access. No page says new apps are refused.
- **India:** no page lists supported countries or mentions India, for the Ride
  Request API, Guest Rides or estimates. The only coverage line is "more than
  750 cities". So India is NOT confirmed either way; ask Uber before planning
  around it.
- **Guest Rides:** runs through Uber for Business and bills the authorising
  business organisation, so a third party cannot book on its own payment.
- **Universal links:** no approval is mentioned, and no page marks `client_id`
  required. `pickup=my_location` is documented, `dropoff[nickname]` /
  `dropoff[formatted_address]` are named in the deep-link FAQ, and no page says
  whether an address alone sets the drop. Checked 2026-10-31:
  `m.uber.com/ul` passes an address-only link on, with no `client_id`, to
  Uber's open-app page. **Not yet tried in the Uber app on a phone.**
- **Why Bo's card may have no coordinates:** nothing in meshi geocodes (the
  Geocoding API is not enabled on the Maps key, and Places is referrer-locked).
  The card uses latitude/longitude only when they appear in a tool result of
  that conversation; otherwise it links by name and address. It is not known
  yet whether Dineout results carry coordinates. If phones show an empty drop,
  enable Geocoding on a server-only key and resolve the address in
  `lib/bo/ride-tools.ts`.
- **Ola** shows only with both ends as coordinates, the same rule as the web
  route screen. **No Uber flag exists:** `lib/partners.ts` keeps Uber and Ola in
  the ungated launch set, so the card is not flag-gated.

**Verified (local dev against production data, flags as above):** landing,
/cart, /dine-out, /m/restaurants, /m/buy/platform show no Zomato / Blinkit /
Instacart / meshi+; /m/paywall forwards to key entry; billing options return
`canPurchase: false`; the callback lands mobile/web correctly and rejects a
tampered return value; admin screens show no raw email or name; the switch
logic passes both directions. **Not verified:** the no-paywall UpgradeDialog
(only reachable at the real daily cap, signed in); a real Swiggy connect and
order (needs a signed-in user's phone + OTP); flags switched back ON in the
browser (blocked from writing production flags for a test — logic-tested
instead).

**LIVE 2026-10-24.** Merged as PR #34 (`a55df40`); production deploy
succeeded; then `mcp_swiggy` and `mcp_providers.swiggy.enabled` were switched
ON (all three servers enabled). Checked on production after: billing returns
`canPurchase: false`, the mobile OAuth return path is live, the Swiggy routes
answer 401 signed-out (not 5xx), and Swiggy still reports our callback as
whitelisted. **First real connect attempt failed** — not Swiggy: the
service-role client bug above (fixed in PR #35, deployed 2026-10-24 13:37 UTC).
**Connect then WORKED** (2026-10-24 13:49 UTC: a `mcp_connections` row with a
refresh token; `mcp_providers.client_id` cached as `swiggy-mcp`). **The first
order attempt then failed** — `/api/agent` returned a silent 500. Reproduced
with Swiggy's live `tools/list` (read-only): **Gemini rejects Swiggy's raw tool
schemas** — `type: ["string","number"]` in `update_food_cart` and a top-level
requirement-only `anyOf` in `search_restaurants` / `search_menu` /
`get_restaurant_menu` — and one bad tool fails the whole request. Fixed by
`lib/mcp/schema.ts` (`sanitizeToolSchema`), which reduces schemas to a widely
supported subset and folds dropped rules into descriptions (Swiggy still
validates real arguments). Verified with all 44 tools: cart / biryani /
Dineout prompts all work, and the cart prompt calls `swiggy_im__get_cart`.
Same PR: the agent's catch blocks now LOG (that 500 was silent); the chat
banner's "Swiggy agent isn't configured — admin needs credentials" was
false (the status route only counted the env var, not DCR); web and mobile
chat now show the server's error message instead of "Something went wrong"
(mobile showed nothing at all); and the badge was rebuilt to Swiggy's official
spec (below).
**Open:** (1) old `@ai-sdk/google` 0.0.52 throws "Type validation failed" when
Gemini returns a candidate with no content parts — seen once in 8 test
prompts (a contrived "say hi in one word"), none on real ordering prompts;
the real fix is the AI SDK upgrade (item 9). (2) **The server Gemini key hit
"You exceeded your current quota" during testing** — check its tier in
Google AI Studio; on the free tier real users will hit it. (3) The agent
counts against the free chat limit (2/day): a free user gets at most 2 agent
turns a day, and the failed attempt above spent one. (4) Still to do: a small
real order.

**Badge fix (2026-10-24):** the first badge used `/builders/brand-logos/*.png`,
which are 344×142 WORDMARKS — squeezed into a square they rendered distorted.
Rebuilt to Swiggy's own badge as measured from their brand page: the 512×512
square logo at 32px (radius 20%), "Powered by **Name**" 16px, 8px gap and
padding, on a solid backing with 8px corners — white/navy in light,
#161616/off-white in dark (tokens in `design/meshi-a11y.css`). The square
logos are vendored in `public/brand/swiggy/` because Swiggy serves them from
content-hashed URLs that change on every Swiggy deploy.
Swiggy's go-live checklist also asks for a staged rollout and an incident
contact (email + Slack) shared with builders@swiggy.in.

## Bo agent (feat/bo-agent)

**Dev database.** Free Supabase project `crave-and-create-dev`
(`kbcbmszyrzzlnvaprvvf`, ap-south-1) — the owner declined paid Supabase
branching. Production's 21 recorded migrations were replayed under the same
names, plus `dev_parity_with_production` for the objects production gained
outside migrations (`swiggy_tokens.client_id/refresh_token`, comment-only
differences in the two quota RPCs). Verified: a fingerprint of every public
column, function body + ACL, policy, trigger (incl. `auth.users`
→ `handle_new_user`), grant, column grant, index and RLS switch hashes
identically on both projects (1,733 objects). Config rows copied (flags,
plans, prices, app_config, MCP providers/servers); **no user data**. The
`client_id` cache is left null so dev registers its own DCR client.
Bo migrations are applied to dev only: `bo_food_profile_and_consent`,
`bo_agent_tasks_and_metering`. **`bo_agent` is ON in dev only**
(2026-10-25); production has no `bo_agent` row at all (Bo SQL not applied).

**Running locally against dev (set up 2026-10-25).**
- `.env.development.local` (gitignored by `.env*`) holds dev's
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` (Dashboard → Settings → API Keys) and
  `BO_APPROVAL_SECRET` (`openssl rand -hex 32`). `next dev` reads it BEFORE
  `.env.local`, so the dev server uses dev while `.env.local` (production)
  is untouched; `next build` and Vercel never read it. Restart the dev server
  after changing it. Gemini still comes from `.env.local`.
- **Trap:** TextEdit saves rich text — the first attempt became
  `.env.development.local.rtf`, Next ignored it and the app silently stayed
  on PRODUCTION (sign-in and Swiggy reconnect went there; checked: no new
  production users or tokens). Format → Make Plain Text first. Quick check
  that the server is on dev: `/api/flags` lists `bo_agent` (production has
  no such row) and `POST /api/bo` answers 401, not 404.
- **Dev sign-in is email magic link only.** Google/GitHub are not configured
  on the dev project ("Unsupported provider: provider is not enabled"); the
  web landing's email option works with Site URL `http://localhost:3000`.
  Mobile onboarding is Google-only, so sign in on web. Supabase's built-in
  mailer allows only a few emails per hour.
- Swiggy connections live in **`mcp_connections`** (`provider_id =
  'swiggy'`), not the legacy `swiggy_tokens` — check there.
- The owner's dev account exists, with Swiggy connected (fresh token +
  refresh) and Bo's memory on. The agent's Browser pane is signed in too.

**Slices.**
1. SDK upgrade 3 → 7 — branch `bo/p1-sdk-upgrade`, PR #38.
2. Data foundations — branch `bo/p1-data-foundations`:
   - `scripts/sql/food-profile.sql`: `user_food_profile` (the row IS the
     consent: it cannot exist without `consent_version` and
     `age_confirmed = true`), `consent_events` ledger. Owners read/delete
     via RLS; writes only through `app/api/bo/*` (service role).
   - `scripts/sql/agent-tasks.sql`: `agent_tasks` (90-day `expires_at`),
     `agent_task_events`, `usage_tasks`, RPCs
     `check_and_increment_task_usage` (same semantics as the fixed chat RPC),
     `agent_task_record_steps` (scoped by user — a forged task id is refused),
     `purge_expired_agent_tasks`; flag `bo_agent` (off) and
     `app_config['bo.limits']` (3 tasks/day, 24 steps/task, 8 steps/turn).
     A plan overrides tasks/day with `features.bo_tasks_daily` (null =
     unlimited), editable in Admin → Plans.
   - `lib/bo/food-profile.ts`, `lib/bo/tasks.ts`, `lib/bo/guard.ts`;
     `GET|PUT /api/bo/profile`, `POST /api/bo/consent` (404 while the flag
     is off); `/api/cron/bo-retention` daily 21:00 UTC (Bearer CRON_SECRET
     only — no `?token=` since it deletes). Export now includes the Bo
     tables; account deletion already cascades them.
   - Task quota fails CLOSED (tasks can place orders); chat still fails open.
3. Consent UI — branch `bo/p1-consent-ui`: `components/bo/BoMemoryCard.tsx`
   at the top of Preferences on web and mobile (meshi-b classes only, so one
   component serves both trees). Itemised notice from `lib/bo/notice.ts`
   (`BO_NOTICE_VERSION` — bump it to re-ask everyone), unticked 18+ box,
   "Not now" by default, separate nudges switch, withdraw = one confirmation
   then delete. `lib/bo/consent-client.ts` holds one shared state per tab and
   mirrors preferences to the server (debounced PUT) only while the user has a
   current consent; `UserContext` setters and `setWeightGoal` (via the
   `crave:prefs-changed` event) trigger it. Flag off = one 404 per session,
   card renders nothing. Verified in the browser against a mocked API (the dev
   service-role key is not available to the agent): grant body, debounce,
   goal sync, nudges, withdraw → no further sync, stale notice → no sync until
   re-consent; AA contrast in light and dark. **Not yet seen signed in on the
   web Settings page** (it redirects without a session).
4. Phase 2 spike (2026-10-25, owner's own Swiggy account, scripts kept
   out of the repo). Findings that shaped the agent:
   - Swiggy tool responses are **text** (markdown with "(ID: …)" ids and ₹
     amounts), not JSON — `/api/agent`'s ₹1,000 cap reads
     `structuredContent.data.total` and so never fires. Tools carry
     `annotations.readOnlyHint`.
   - UPI is live for the account (8 UPI apps, Cash, Swiggy Money). UPI flow:
     place → `PENDING_PAYMENT` → user pays in their UPI app →
     `check_payment_status` once per user turn → `confirm_order` on success or
     timeout, never on FAILED / refund. Owner placed one real order end to end
     and saw it in the Swiggy app; payment hand-off was then skipped by the
     owner as proven.
   - Swiggy's tool docs now say **no cart-value limit** for any method; Bo
     does not apply the old ₹1,000 Food cap (Swiggy refuses with a reason if
     an order is not allowed).
   - **No cancel tool**: Food/Instamart cancellation is Swiggy customer care
     (080-67466729); Dineout bookings are cancelled in the Swiggy Dineout app.
   - Leftover: Tata Salt 1 kg in the owner's Instamart cart (owner to remove).
5. Phase 2 server — branch `bo/p2-agent`: `POST /api/bo` (flag-gated, no BYOK).
   - `lib/bo/policy.ts`: per-`<service>.<tool>` decision. Orders/bookings
     (`place_food_order`, `checkout`, `book_table`, Dineout `create_cart`)
     need the user's tap; cart edits + `confirm_order` run; address
     create/delete and `report_error` are never offered; any OTHER tool runs
     only if Swiggy marks it read-only, else it is refused (since 2026-12-12).
   - `lib/bo/swiggy-tools.ts`: AI SDK 7 `toolApproval` +
     `experimental_toolApprovalSecret` (`BO_APPROVAL_SECRET`, ≥32 chars;
     unset = Bo cannot order or book at all). The approval reason is JSON
     `{action, service, summary}` where summary is Swiggy's own cart text.
     A fingerprint of the money parts of the cart (₹ amounts, ids,
     quantities) is stored on the FIRST approval request
     (`approval_requested` event) and re-checked on a fresh cart right before
     placing — mismatch = `cart_changed`, nothing ordered. Trap: the SDK
     calls `toolApproval` again on the answer turn, so the request is
     recorded once and the first one wins.
   - `lib/bo/messages.ts` converts messages without
     `ignoreIncompleteToolCalls` (which would drop the approved call) and
     drops only stale unanswered approvals. `lib/bo/prompt.ts` adds the food
     profile only under a current consent; without consent the task row
     stores an empty intent (metering + approvals only).
   - One task per first request (quota), `X-Bo-Task-Id` header → client
     sends `taskId` back; per-turn and per-task step caps.
   - Verified with a mock model + fake Swiggy server against the real
     modules: approval before checkout, Swiggy's bill on the card, ETA-only
     change still places, quantity change → cart_changed, forged input and
     missing secret → nothing placed, request recorded once.
   - Merged: PR #41.
6. Approval card — branch `bo/p2-approval-card`, merged as PR #42. With `bo_agent` on, the
   in-app agent buttons talk to `/api/bo`; off, chat is plain. (`?agent=1`
   links and the old `/api/agent` are retired: see `lib/chat-handoff.ts`.)
   - `lib/bo/agent-client.ts`: transport that keeps the task id from
     `X-Bo-Task-Id` and sends it on every turn (also the automatic resend
     after a tap, `sendAutomaticallyWhen`); a new thread starts a new task.
   - `components/bo/ApprovalCard.tsx`: Swiggy's bill text, payment method in
     words, "Bo never sees your payment details", cancellation note (customer
     care / Dineout app), Place order / Change. States: approved, not placed,
     waiting for UPI payment, cart changed. `BoReply` renders a Bo message in
     part order so a follow-up sits BELOW the card. meshi-b classes only.
   - Verified on mobile against a mocked `/api/flags` + `/api/bo` stream:
     card renders, tap → resend with the task id and the signed approval,
     Change → `approved: false`, one Swiggy badge, AA in light (min 5.45)
     and dark (min 6.15). **Web not seen in a browser** (needs a session);
     same component, tsc + build only.
7. **Signed-in check against dev — superseded by item 10 (done 2026-10-28). Was blocked on Gemini quota
   (2026-10-25).** Web `/chat?agent=1` in the Browser pane, request: "Check
   out my current Instamart cart exactly as it is — don't add, remove or
   change anything. Use my preselected address and cash on delivery."
   - Passed: consent grant + profile PUT 200; `/api/bo` 200; one task
     created and counted once; intent stored (consent on); Instamart
     `get_addresses` ran ok and was logged; on the model failure the steps
     were still recorded and the chat showed "Bo couldn't reach the AI
     model"; Regenerate continued the SAME task (no second task charged).
   - Blocked: `gemini-2.5-flash` on the free-tier key in `.env.local` —
     "You exceeded your current quota", including the first call of a retry
     70 s later, so the DAILY free quota is spent. Resets at midnight Pacific
     (12:30 IST); usage at https://ai.dev/rate-limit. Owner chose to wait.
   - **Resume:** same request (a new chat = 1 more task; 1 of 3 used today
     before the reset). Expect get_cart → get_payment_options → checkout →
     Approval card with Swiggy's real bill. Check the task row, the
     `approval_requested` event with a fingerprint, then tap **Change —
     never Place order** and confirm `approval_rejected`. If Bo tries to
     edit the cart instead, stop and tell the owner. Then look at the web
     card (first time signed in).
   - Owner's Instamart cart still holds Tata Salt 1 kg from the spike; it is
     the cart this check uses, and nothing may be ordered.
8. ~~Idea: offer only the service in play via `activeTools`~~ — DONE in
   item 14 (branch `bo/trim-gemini`).
9. Step trace ("What Bo did") — branch `bo/step-trace`. Owner picked
   variant B of three sketches (chips row / timeline / one status line).
   - `components/bo/StepTrace.tsx`: one plain-language line per Swiggy
     call, built only from the message's tool parts (label table keyed by
     the bare tool name, search query appended). Done = forest tick,
     running = pulsing dot (`mm-ring`, off under reduced motion),
     `rate_limited` / reconnect / tool errors = burnt warning line.
     Approval tools are left out — their card is the step.
   - Open while the reply streams (header = the live step, "· step N");
     folds to "Bo took N steps on Swiggy" when the reply ends or a card is
     waiting. The user's own tap wins. While a trace is showing, the
     screen's generic thinking dots are hidden (they would repeat it).
   - `BoReply` / `boSegments` moved to `components/bo/BoReply.tsx` (no
     import cycle); the trace sits where Bo's first Swiggy call happened.
   - Verified on mobile with a mocked `/api/bo` stream paused mid-task:
     open + live header, retry line amber, dots hidden; after the card
     arrives it folds, sits above the card, tap toggles; no horizontal
     scroll at 375px. AA light min 5.42, dark min 6.03 (text and icons).
     **Web not seen in a browser** (web chat needs its own sign-in); same
     component, tsc + build only. Merged: PR #44.
10. Signed-in check DONE (2026-10-28, web, dev) + Approval card bill fix —
    branch `bo/approval-bill`.
    - Found by the live run: Swiggy's cart reply is model instructions +
      JSON (also in `structuredContent`). The card showed it raw — the
      user's phone and coordinates, cut at 1,200 chars before the total.
      Now `cartBill()` (lib/bo/approval.ts) lifts items, fee lines, To Pay
      and "Work · B17, Mumbai" from the JSON; the card renders rows. Only
      the Instamart shape is measured; Food uses the same tolerant fallbacks.
      No structured bill and no ₹ in the cleaned text → approval DENIED
      (never ask to approve a bill the user can't see).
    - Fingerprint is taken over the bill when there is one (names,
      quantities, every amount), else over the text as before.
    - Change tap: Bo used to call it "something went wrong"; the denial
      reason and prompt now say it's the user's choice. The rejection event
      names the tool, and the task goes back to `planning`.
    - Prompt: the card IS the "explicit confirmation" Swiggy's tool
      descriptions ask for — Bo was asking "Is that correct?" in text,
      then lost the thread on "Yes". A named payment method is used as is.
    - Verified live (Instamart, 1 × Tata Salt, ₹94, cash): card shows the
      bill, AA light 4.7 / dark 6.68, `approval_requested` with a 32-char
      fingerprint, Change → `approval_rejected` (im.checkout) → planning,
      nothing placed. Dev tasks used: 4.
    - Swiggy's MCP cart is NOT the cart you see in the Swiggy app: an item
      added in the app never showed up for Bo (twice). Items Bo adds via
      `update_cart` do.
    - **Owner's Instamart cart holds 1 × Tata Salt 1 kg (Work)** from this
      check — Bo added it with the owner's OK. Nothing was ordered.
11. Web sign-in race — `UserContext` set `hydrated` before reading the
    session, so `/chat` bounced signed-in users to `/`. Fixed in PR #45
    (into feat/bo-agent). **The same bug is live on `main`.**
12. Food + Dineout live checks (2026-10-28) — branch `bo/food-cart-and-auth`.
    - Food got as far as: search → menu → `update_food_cart` (1 × Idli
      Sambhar, owner's OK) → `get_food_cart`, then Gemini's free quota ran
      out (twice, after a 70 s wait too — daily quota). Dineout not run.
    - Found with a read-only dev call instead: **`get_food_cart` REQUIRES
      `addressId`**. The approval check read it with `{}` → every Food
      order would have been denied. Now passes the order's `addressId`.
    - Food's cart lives only in `structuredContent` (`data.items`,
      `data.pricing` {item_total, delivery_charge, taxes_and_charges,
      to_pay}, `data.restaurant.deliverySubtitle` "ETA to Name: address").
      `cartBill` reads it; unknown pricing fields are still shown; the
      name is dropped from the address. Text fallback = Swiggy's item and
      total lines.
    - `requireUser` (lib/auth-guard.ts, shared by every route, also on
      `main`) answered 401 when Supabase Auth was unreachable
      (ECONNRESET) → the web chat signed the user out of the page. Now
      503 "try again".
    - **Owner's Swiggy Food cart holds 1 × Idli Sambhar (₹248 with fees,
      Work).** Nothing ordered.
    - Dev `bo.limits.tasks_daily` was raised to 6 for this run and set back
      to 3.
    - **To finish:** Food card + Change, then a free Dineout booking card +
      Change, once Gemini's quota resets. Gemini's free quota is the
      bottleneck for live testing — see item 14.
13. "Bo can order on Swiggy" switch — under the message box on web and
    mobile chat, only when `bo_agent` is on. Replaces `?agent=1` as the way
    in (a link only fills the message box; only in-app buttons turn it on). The
    choice is remembered per device (`lib/bo/agent-mode.ts`, localStorage —
    a convenience, not a permission; the server gates are unchanged).
    Turning it on checks the Swiggy connection first and points to Connect
    if missing. First time on, `AgentIntro` takes the greeting's place:
    "Bo is now your food agent" — decides cook/order/dine, fills the
    Swiggy cart, nothing ordered or booked until you tap, you pay on
    Swiggy/UPI. While on: chip "Your food agent" (web), header
    "Bo · your food agent" (mobile), agent subtitle and placeholder.
    Flipping it mid-chat starts a new chat (a thread belongs to one mode).
    Verified on dev: on/off, intro + Got it, new chat on flip (mocked
    /api/bo), 375px with no horizontal scroll; contrast light/dark — label
    11.4/13.9, hint 5.1/7.5, track 7.6/3.7, knob on track 8.0/3.07.
14. Smaller Gemini calls — branch `bo/trim-gemini`. Measured on dev: the
    40 Swiggy tool definitions are ~62k characters (~15.6k tokens) and were
    sent on EVERY step; one Instamart `search_products` result was 45k
    characters and then rode along in every later step and turn.
    - Tools per step (`activeToolNames`, lib/bo/swiggy-tools.ts): until Bo
      has used a service, only each service's way in (7 tools: the three
      searches, `your_go_to_items`, `get_food_orders`, one `get_addresses`).
      After that, that service's full set plus the others' way in, so it
      can still switch. The service carries over between turns (last tool
      in the thread) and follows Bo's latest call inside a turn
      (`prepareStep`). Approved calls are unaffected: the SDK checks them
      against the full tool set, and `activeTools` only filters what the
      model is offered.
    - Results (`compactToolResult`, lib/bo/trim.ts): anything ≤ 4,000
      characters is returned exactly as before (carts, orders, payment
      status — the approval and PENDING_PAYMENT logic depend on those).
      Bigger results drop images/badges, cap lists at 10 (then 6, then 3)
      with a "…N more not shown" marker, and drop Swiggy's second copy of
      the same data. Ceiling 8,000. Live dev: Instamart search 45,222 →
      6,256 (skuId/spinId/productId kept); restaurant menu 7,899 → 7,239.
    - Offline check with a scripted model: step 0 offered 7 tools, step 1
      (after an Instamart search) 17; the 41k result reached the model as
      ~3.9k.
    - Not yet live-tested against Gemini (quota) — the next Food/Dineout
      check is the live test.
15. "Cook it yourself" — branch `bo/cook`. Bo now picks between cook,
    order in and a table (prompt: cook fits cooking/recipe/healthy/saving
    money/time on hand; order in fits hungry-now and late nights).
    - One internal tool, `meshi_cook__show_recipe` (lib/bo/cook-tools.ts),
      always offered next to the Swiggy tools. The recipe IS the tool
      input, so cooking costs no extra model call; execute only logs the
      step and sets the task mode to `cook`. No approval (no money).
    - Chat renders the input as `BoRecipeCard` (components/bo): name,
      why, time / serves / kcal, "You'll need" (8 shown, Show all), step
      count. Buttons: Start cooking (web /recipes/<slug>/cook, mobile
      /m/recipe, via setActiveRecipe), Get ingredients (sends "Get the
      ingredients for X on Instamart" → Bo shops behind the usual Approval
      card), Add to today's <meal by the clock> (local planner).
    - "Bo is writing a recipe…" placeholder while the input streams; the
      step trace leaves the recipe out (the card is the step).
    - Verified on dev /m/chat with a mocked /api/bo stream (the dev
      session had expired, so web /chat was not rendered; same component):
      card, all three buttons, AA light/dark (lowest 5.45 / 6.15).
      Not live-tested against Gemini (quota).
16. Task status card — branch `bo/task-card`. A strip pinned to the top
    of a Bo chat (web and mobile): kind of task, progress, and one line of
    what is happening or what the user must do.
    - Stages: order/grocery Finding → Cart → Your OK → Payment → Placed;
      table Finding → Slot → Your OK → Booked; cook Finding → Recipe.
    - Read from the thread (lib/bo/task-status.ts `boTaskStatus`) — tool
      calls, the Approval card's state and bill (To Pay), PENDING_PAYMENT,
      check_payment_status, confirm_order, tracking. No server call, no
      polling at this stage; item 17 later added a poll, only while the
      strip shows Payment.
      Reads after the order (payment options, past orders) never move it
      back. "Your turn" badge when the user must act (approve, change,
      pay). Hidden in plain chat.
    - Verified: 16 synthetic threads (search, cart, approval, Change,
      approved, pending payment, paid + confirmed, cash, cart_changed,
      rate-limited, table booked, cook, cook → groceries, no regress) and
      on dev /m/chat with a mocked stream (sticky strip; Change → "You
      asked for changes"); AA light/dark (lowest 5.45 / 4.95 badge).
17. Payment follow-through (Phase 3) — branch `bo/follow-through`, merged as
    PR #52 (2026-10-31). After a
    UPI order comes back PENDING_PAYMENT, meshi itself watches the payment
    and confirms the order; the user no longer has to say "I've paid".
    - lib/bo/follow.ts `watchPayment`: runs in Next `after()` once the
      turn's stream ends (survives the tab closing). Polls
      check_payment_status every 8s; confirm_order on the first SUCCESS or
      at the 5-minute cap (Swiggy's contract, confirm is idempotent); never
      on FAILED or REFUND. The status is read from the structured status
      field, not the text — Swiggy's text quotes the words SUCCESS/FAILED in
      its instructions. Budget = maxDuration (300s) − 20s per invocation.
    - The watch lives in agent_tasks.plan.payment (paasId, orderId, cart and
      address ids, lat/lng, amount, startedAt, result). A 30s lease, taken by
      optimistic concurrency on updated_at (`updatePlanIfUnchanged`), keeps
      two watchers from double-confirming.
    - GET /api/bo/tasks/[id]: the page polls it every 10s while the strip
      says "Payment"; it restarts the watcher if no lease is held (so a task
      that outlived one function resumes on any device) and returns the
      outcome. The status strip moves to Placed / Booked or to a warning.
    - Notifies on the outcome (lib/bo/notify.ts): web push + native push from
      notification_subscriptions; recorded on the task timeline, NOT
      notification_log (the daily-nudge cron dedupes on it). No WhatsApp
      (needs a template).
    - The next Bo turn gets a PAYMENT line (`paymentLine`) so Bo knows the
      outcome; the prompt tells Bo not to call check_payment_status /
      confirm_order itself.
    - Verified offline only (scripted watcher with fake Swiggy): SUCCESS →
      confirm + notify; FAILED/REFUND → no confirm; cap → confirm (timeout);
      lease held → nothing; out of budget → lease released; Instamart args;
      status parsing ignores instruction text. **Not live-verified** — needs
      a real UPI order by the owner.
    - Deferred: periodic tracking pushes (need a cron/workflow); the Approval
      card's "Waiting for payment" line doesn't change (the strip is
      authoritative); the strip's own check_payment_status reading (only
      when Bo calls it manually) still matches on text.
18. Pay button and device-aware UPI — branch `bo/pay-button`, merged as PR #55
    (2026-10-31). Real test 1 (order 252395209900641) stuck because
    meshi never showed a way to pay.
    - The Approval card now shows Swiggy's `bridgeUrl`: "Pay ₹…", or "Show QR
      ₹…" for a QR order. `compactToolResult` drops structured data, so the
      tool output carries `payUrl` explicitly.
    - lib/bo/device.ts reports phone / desktop with every turn (Capacitor
      native → phone; else `userAgentData.mobile`, else user agent; tablets
      count as desktop). Swiggy's widget does this for itself and its docs
      say never to ask the user. `deviceLine` tells Bo what to offer.
      Desktop UPI = `generateUPIQR: true`, no `intentApp`; a desktop order
      with `intentApp` is refused in `toolApproval`, so Bo must retry as a QR.
      An app intent cannot open on a computer: that was real test 3.
    - Payment window is never under 5 minutes. Honouring Swiggy's
      `maxTimeToPollForInMs` closed the Google Pay order
      (252404362997606) after 74s; the value it sent then was not logged.
      The QR order received 300000.
    - Pending results carry `orderState: NOT placed yet`, and the prompt
      forbids saying placed on PENDING_PAYMENT (Bo did say it). An error
      from an order tool now returns `{ error }`, so it can't read as "Order
      placed". Pay disappears once the payment has an outcome. Timeout copy
      no longer claims the order wasn't placed, since a late success is
      reconciled by Swiggy.
    - The task log now keeps `paymentShape`: keys, status, result, isQrFlow,
      poll limits, `paymentPresentation`, upi scheme + length and the bridge
      path. Never ids, links or amounts.
    - Cards, netbanking and wallets are not in Swiggy's MCP: Bo says so and
      points to the Swiggy app. Cash on delivery and Swiggy Money are offered
      when `get_payment_options` returns them.
    - Live on desktop, Instamart (order 252405556947364, ₹182): QR request
      accepted (`isQrFlow: true`) despite `place_food_order` saying to leave
      `generateUPIQR` blank; `bridgeUrl` opens Swiggy's "Scan to pay" page
      (`mode=qr`) with a working QR. The owner scanned without paying and
      Swiggy reported terminal `failed` after about 38s; no confirm_order,
      card and strip updated, Pay removed. `upiIntentUrl` is a real `upi://`
      string, but we keep Swiggy's page and do not render our own QR.
    - Pay another way: after a failed payment the card offers it; after a
      timeout it reads "I didn't pay, pay another way", because they may have
      paid; no button after a refund. One tap sends Bo that message and Bo
      fetches get_payment_options, so COD appears when Swiggy returns it. A
      task can now pay twice, so `paymentKey` (the watch's startedAt) ties the
      poll and the card to the latest order. The button is not live-verified.
    - **Not verified:** a completed payment through to confirm_order on this
      code; phone browser Pay; native Pay (`openOutside` → @capacitor/browser);
      Food QR; COD. Swiggy's bridge page behaviour for an app-intent order on
      desktop was not inspected.
19. Ride hand-off — branch `bo/ride-handoff`, merged as PR #57 (2026-11-04).
    - `meshi_ride__show_ride` (lib/bo/ride-tools.ts) renders a card
      (components/bo/BoRideCard.tsx) that opens Uber with the destination
      filled in; Ola only with both ends as coordinates. The user confirms and
      pays in Uber; Bo never requests a ride (see "Uber Ride Request").
    - A successful `book_table` result carries `AFTER_BOOKING`, telling Bo to
      show the card in the same turn, because a prompt line alone got a text
      offer instead.
    - Verified: a direct ride request called the tool with real Gemini; the
      card on web light and mobile dark at 375px, contrast and Ola gating.
    - **Not verified:** the card after a real Dineout booking (the reruns hit
      Gemini's daily quota); the link in the Uber app on a phone.

**Where Bo stands (2026-11-09; updated 2026-12-12).** Items 1–19 are in production (#60, merged
into `main` with `bo_agent` ON; still ON 2026-12-13). #62 changed how chat links and buttons
reach Bo (see "Since Bo shipped"). Nothing in the list below has been recorded as done since. Tested before the merge on the
`feat/bo-agent` preview, which uses the production database: sign-in (the
preview URL was added to production Supabase's redirect URLs) and Swiggy,
connected on the production site because Swiggy allowlists only that
callback (and localhost), not preview URLs. In order, what is left:
1. Owner: check orders 252395209900641, 252404362997606 and 252405556947364 in
   the Swiggy app (none confirmed by Bo) and whether any money left the
   account. Also the 2026-11-09 preview test order (production task, placed
   09:35 UTC): payment stayed pending ~5 min, timed out, `confirm_order` was
   sent and the task marked failed — check it the same way. The Work card reads "B17, Mumbai" but the Swiggy app showed B603,
   Bhoomi Samarth; confirm which address is right.
2. One real paid order on a phone and one paid QR order on desktop, plus Pay
   another way on a real failed order and one cash-on-delivery order. Phase 3's plan check (end the request
   mid-payment; force a retry, no duplicate order) is part of this. Dev's
   `tasks_daily` is 3 (it was raised to 10 for testing and restored).
3. Live checks once Gemini quota allows: Food, Dineout and cook on dev,
   tapping Change only, never Place order or Book. The ride card after a
   booking needs one real Dineout booking, by the owner.
4. Owner signs in on dev, to see the web /chat recipe card and status strip;
   both were verified only on /m/chat (the dev session had expired).
5. The open items of the list below (DPDP review, Swiggy DPA), now
   post-launch; and the rollback drill was NOT run before the merge. Roll back
   only as described in the index at the top, never past #62.
6. Production `GOOGLE_GENERATIVE_AI_API_KEY` may be free-tier (20 requests
   a day for everyone): check it in AI Studio.
Optional afterwards: Phase 4 nudges, tracking pushes.

**Was "Before the final merge to `main`" (merged 2026-11-09):** ~~set `BO_APPROVAL_SECRET` and
`NEXT_PUBLIC_GRIEVANCE_EMAIL`~~ — both set in Vercel 2026-11-04 (names and
environments checked, not values; the secret must be ≥32 chars);
~~apply `food-profile.sql` and `agent-tasks.sql` to production~~ — applied
2026-11-04 as Supabase migrations `bo_food_profile` and `bo_agent_tasks`
(verified: 5 tables with RLS, the 3 RPCs service-role only, `bo_agent` off,
`bo.limits` 3/24/8); final notice text and retention reviewed
against the DPDP Rules, and the Swiggy DPA / processing-region question
answered (plan, "DPDP compliance").

## Dead ends — do not retry

1. **[RESOLVED 2026-10-24 — our callback is allowlisted; see "Swiggy-only
   launch"]** **Swiggy MCP OAuth from a web origin.** Gated to an allowlist of AI clients;
   a custom origin gets "Oops, Vercel isn't whitelisted yet". The Phase 8
   registry makes the SYSTEM provider-agnostic but cannot make a third party
   accept us. **AMENDED — read "Swiggy MCP: Dynamic Client Registration" below
   before acting on this.** The allowlist half is still true (redirect URIs are
   exact-match and registered by Swiggy by hand), but the assumption that we
   were waiting on a client id was WRONG: Swiggy issues none, and we now
   self-register. Instacart/Zomato/Uber are seeded as disabled placeholders with no
   endpoint URLs because no public MCP endpoint is known for any of them.
2. **`whileInView` with `initial={{ opacity: 0 }}`.** Renders as a black void in
   headless capture. Animate transform only. The web landing page still
   violates this and should be fixed during the web re-skin.
3. **Blanket `sed` over hardcoded hex.** Corrupted the Razorpay `theme.color`,
   which runs in a third-party iframe where CSS custom properties do not
   resolve. Convert file by file.
4. **Trusting Bash cwd across worktrees.** Run `pwd` before any git write.
5. **Deleting branches without an explicit ask.** The user has declined twice,
   including `local-backup` (an orphan root commit — the only one with
   genuinely unrecoverable content).
6. **`npm run build` without dummy Supabase env** fails during prerender.
   Prefix with `NEXT_PUBLIC_SUPABASE_URL="https://dummy.supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="dummy"`.
7. **Google OAuth inside a Capacitor WebView** returns `disallowed_useragent`.
   Fixed via `@capacitor/browser` + the `com.cravecreate.app://` deep link in
   `lib/native-auth.ts`, but it needs the Supabase redirect URL added (blocker 3).
8. **`rm -rf .next` while the dev server is running** breaks it with ENOENT
   manifest errors that look like app failures. Restart the server.
9. **Deleting `app/(mobile)/m/meshi.css` requires converting every screen
   first** — it was the only definition of `.col`, `.scroll`, `.ph-*`, etc.
   `mobile.css` now provides them.

## Key decisions

- **One Next app, two root-layout route groups**, not a Turborepo — App Router
  route handlers cannot live in a shared package.
- **Capacitor stays** (remote-URL). `server.url` **must be pinned to a promoted
  alias before `npx cap add ios`** — it is frozen into every install forever,
  and an auto-advancing alias means one bad web deploy bricks every app with no
  store rollback. Currently reads `CAP_PROD_URL` and still defaults to the old
  auto-advancing alias.
- **RevenueCat** for IAP. Until products exist, `/api/billing/options` reports
  `canPurchase: false` for ios/android and the paywall shows only the free BYOK
  path — compliant and shippable rather than a dead purchase button.
- **`allowNavigation` lost its `*.vercel.app` wildcard**, which had let the
  WebView navigate to anyone's Vercel deployment.
- **Fail-mode asymmetry preserved deliberately**: chat fails open, photo fails
  closed on `PGRST202`. Harmonizing it in the same change as DB-driven limits
  would make a regression unbisectable. Parked behind
  `app_config['limits.fail_mode']`.
- **Audit logging is best-effort** — a failed audit write does not block the
  mutation. Revisit if this ever backs a compliance requirement.
- **The orange is retired** in favour of forest green — **done repo-wide in
  Phase 10d**, including the four places CSS could not reach:
  `UpgradeDialog`'s Razorpay `theme.color`, `scripts/gen-resources.mjs` (which
  also stopped drawing a letter "C" and now draws Bo), the `assets` npm script,
  and `public/manifest.json`, whose PWA colours were found last and were still
  on the old palette. `resources/*.png` were regenerated in the same commit.

## Environment

- Supabase `lxaaclelfhjmqrhdqzxp`; both apps already shared it before this work.
- 6 users, 3 active in 30 days. `pro_subscriptions` empty. No native binary has
  ever shipped.
- Migrations are plain `.sql` in `scripts/sql/`, applied by hand. No migration
  tool.
- No test suite. The gates are `npx tsc --noEmit`, `next build`, `eslint`,
  **`npm run check:hex`** (the CI hex/rgba gate — `.github/workflows/
  design-tokens.yml`, baseline at zero) and browser checks. That is the whole
  safety net; there is nothing that would catch a behavioural regression.
- Both deployments still live and serving the OLD code:
  `create-shop-crave.vercel.app` and `create-shop-crave-mobile.vercel.app/m`.
- `proxy-server/` contains only `node_modules` and is referenced by two env
  vars but zero source files — dead scaffold, safe to delete.

## Suggested next step

**Phase 10 (the entire meshi re-skin, 10a–10e) is done, and so is the later
w6a–w9e web redesign** — for that, read "The web redesign against the NEW
design file" further down; the boards this section cites (w2a, w3a, w3b, w4a…)
no longer exist in the design file. What follows is kept
for its per-screen decisions and traps — read it if you're touching one of
these screens again — not as a live task list. For what's actually next, skip
to the end of this section.

1. **Finish 10c — the per-screen web conversions.** The foundation and the
   sidebar have landed (see the 10c section above). What remains is the actual
   screen work, and it is still the largest block of Phase 10:
   - **the topbar**, which could not land until each page's own sticky header
     was removed — that is why it was held back. It now ships per-screen, as
     part of the conversion that deletes that page's header: chat (w3a) and
     planner (w4b) both have it. Remaining pages still carry their own
     headers, so this stays open until they convert. **The 336px right rail
     is still per-screen too** — chat has one ("From this chat"); no other
     screen does, and w4b does not draw one;
   - ~~the landing page~~ — **DONE**, including the how-it-works mascot
     animations (mm-bob/mm-dot/mm-twinkle/mm-poploop/mm-deliver + hover
     micro-interactions). All 10 bands match wLa and the sequence is asserted
     in the browser. `.section-dark`/`.section-light` are gone, replaced by
     `Section tone="cream|cream2|forest|plum"`. See the 10c notes below for
     the traps — including a THIRD one found after this was first marked
     done.

     **Corrected LATER, after 10c was already closed** (trap 10 below):
     display weights were 600/500 instead of the artboard's 800, and the CTAs
     were the legacy `.btn-pill-*` rather than meshi's `.pill-*` — wrong
     weight, height and press animation. The nav was 48px with a bare-text
     sign-in; wLa is 76px with a `pill-secondary pill-sm` + `pill-primary
     pill-sm` pair. All fixed and measured against the source declarations.
     **wLa's centred Features / Recipes / Integrations / Pricing link row is
     still deliberately NOT built** — only two of the four have anywhere to go
     on this page and there is no pricing or public-recipes route, so it would
     be half dead links, the same call AppShell's sidebar made about Discover.

     **The testimonials section is gone**, replaced by an "at a glance" band
     (headline + one wide photo + four fact cards). See the "Fabricated
     marketing content" note below for what was and was not put in it.
   - ~~sign-in~~ — **DONE.** `components/AuthButton.tsx` + the landing's auth
     modal now match w1b's CARD (Bo circle, "Welcome back", provider stack).
     Stayed a modal, not a new route — see the 10c decisions below for why,
     and for what the artboard shows that was deliberately not built.
   - ~~chat~~ (`w3a`) — **DONE.** `app/(web)/(app)/chat/page.tsx`'s old sticky
     header (brand mark, avatar dropdown with Saved/Planner/Arena/Settings/
     theme/sign-out, usage badge) is replaced by w3a's topbar — this was the
     page the topbar work was held back for, since the sidebar (AppShell)
     already covers that nav. **Both gaps this note used to record are now
     CLOSED** — see `components/web/SidebarAccount.tsx`. `.side-acct` was a
     static display, so sign-out took an extra hop through Settings → Account
     and the theme toggle had no home at all in the logged-in app
     (`ThemeToggle.tsx` rendered only on the pre-auth landing). That block is a
     real menu now and owns both. Message bubbles, the typing
     indicator (Lottie stays for streaming; a real `.card`+`mm-dot` pulse
     backs pre-first-token loading), and the input pill are restyled onto
     meshi. A new "From this chat" rail tracks the most recent recipe live
     from `messages` and offers a real Instamart deeplink for its
     ingredients — not the artboard's "Missing 1 item" priced agent-cart row,
     which nothing on web actually computes (that is mobile-only, see
     `/m/buy`). The model picker shows the REAL active model (Gemini by
     default, or your BYOK provider) and opens the real `ApiKeyDialog` on
     click rather than faking a live switch — there is no in-place model
     switching in this product, and "Grok" is not a supported provider
     anywhere in the codebase, so it is not rendered (same category as
     sign-in's dropped "Continue with Apple"). Camera/mic icons from the
     artboard's input bar are also dropped — no attach or voice capability
     exists in `/api/chat` to back them. The Pro upsell price (₹749) was
     checked against `UpgradeDialog`'s real Razorpay amount before writing
     it, not copied from the artboard's stale ₹399 — the mobile paywall work
     found and fixed exactly that class of bug once already.

     **Two bugs found and fixed while building** (see the 10c traps below for
     the general pattern both belong to): the fixed input bar's `right-0`
     didn't know about the new rail, so its gradient background painted over
     the rail's bottom card and clipped the "Go Pro" button —
     `.chat-input-bar` unlayered override at the same 1100px breakpoint
     `.chat-rail` hides at fixed it. And the page root used `h-screen`, which
     used to be the true viewport root; nested inside AppShell's `.main` now,
     that sized against the full viewport a second time inside an
     already-constrained flex slot — changed to `h-full`.

     Verified: `tsc --noEmit` and `next build` clean (69 routes); eslint's 5
     findings confirmed identical to the unmodified original file via
     `git stash` comparison, plus one new instance of a "Compilation Skipped"
     category the original already had two of, unfixed — no new class of
     problem. Chat requires a real session, so verification used a
     **temporary, never-committed** local bypass of the auth redirect
     (confirmed removed via `grep` before committing) — checked at 1280 and
     375px: topbar, the real `ApiKeyDialog` opening from the model picker,
     empty-state greeting/suggestions, input, and the rail including the
     input-bar fix. **Message-sending itself was not exercised** — needs a
     real account, and touches unchanged `/api/chat` logic this pass didn't
     modify.
   - ~~recipe view~~ (`w3b`) — **DONE.** `components/RecipeView.tsx` and
     `components/RestaurantView.tsx`, both rendered inline in chat, are off
     Midnight Kitchen hex (were 12 and 21 hardcoded values respectively). The
     recipe card follows w3b: a `duo-forest` photo hero with time/kcal/
     difficulty badges and the title overlaid, a summary column with three
     pill actions (forest "I ate this" logs to the tracker, lime "Order ·
     ₹total" opens the Instamart agent flow, plum "Add to plan" — real
     equivalents of the artboard's Cook/Buy/Dine-out, since web has no `/m/buy`
     flow or dine-in booking to point at), then an ingredients card of mascot
     tiles (reusing `lib/ingredient-mascot.ts` from the mobile build) that
     double as per-item store links — collapsing what used to be two separate
     ingredient lists (a summary grid and a duplicate priced list) into one.
     `RestaurantView.tsx` has no dedicated web artboard, so it kept its
     existing map/carousel/sort structure and was tokenized in place: card
     shadows and the numbered-pin badge now use `--m-*`/`--m-shadow-lift`
     instead of orange-tinted rgba, the star rating uses `--m-orange` ("carrot
     / ratings" per DESIGN.md), filter chips use `var(--m-on-deep)` for active
     text, and the Google Map's dark Apple-style theme + marker pin (which
     was still drawing in the retired `#ff6b35`) is now a literal-hex-but-
     meshi-toned cream style with forest-green pins — literal hex stays
     correct here since it's Maps style JSON / an SVG data-URI, both allowlisted
     in DESIGN.md, but the retired orange had no excuse. Partner brand colours
     (Blinkit/Swiggy/Instacart/Zomato swatches, the Google-blue "you are here"
     dot) are untouched — allowlisted. Verified: `tsc --noEmit`, `next build`
     (69 routes) and `eslint` clean (2 pre-existing warnings, no new ones);
     rendered both components with sample data on a temporary,
     never-committed `/scratch-preview` route inside `(app)` (avoids the
     auth-redirect entirely rather than bypassing it) at 1280px — confirmed
     token colours resolve via `getComputedStyle` (forest/lime/plum pills,
     forest badges), all 6 ingredient tiles render mascot SVGs with correct
     per-store deep links, the store dropdown opens and switches brand
     colours, and all 3 sample restaurant cards render with working sort
     chips. **Not exercised**: the map itself (Maps key is
     referrer-restricted off localhost — pre-existing blocker 5, not this
     change) and the mobile carousel/IntersectionObserver path.
   - ~~tracker/planner~~ (`w4b`) — **DONE.** `app/(web)/(app)/planner/page.tsx`
     loses its own sticky header (back-arrow to /chat + title) for w4b's
     topbar — the same swap chat made for w3a, and the second of the two pages
     the topbar work was held back for. `TrackerView` is now the artboard's
     two-up (`.tracker-grid`: calorie ring + macros | week chart) over a
     full-width meals card. `CalorieRing` keeps SVG rather than the artboard's
     conic-gradient (same silhouette at 150/19, but an arc can animate and a
     conic-gradient cannot) and its centre now reads CONSUMED — "780 of 2,000"
     — with remaining as the headline beside it, so each number appears once.
     `MacroBars` moved onto meshi's `.progress` with the artboard's
     lime/orange/plum tones, matching the mobile plan tab's `Macro` helper so
     a nutrient is the same colour on both surfaces. `WeeklyChart` uses
     meshi-web's `.bar` and **scales to the goal, not the tallest bar** — the
     mobile week-screen decision, carried over so the same data doesn't tell
     two stories. `MealLogList` is flat and ordered by meal type (the artboard
     puts the type in the row title, which is the same information in less
     space; the per-group kcal subtotal goes because the ring already is the
     day total) with ingredient mascots standing in where there's no photo.
     **Artboard elements deliberately not built:** the topbar's SEARCH FIELD
     (it would have nowhere to go — Discover is /m-only, which is exactly why
     AppShell's sidebar omits it) and the bell's UNREAD DOT (`notification_log`
     has a delivery status but no read state, so a dot would be a fabricated
     count — same call the mobile profile row made). **Kept despite not being
     drawn:** the Goals gear (nothing else sets the targets every number here
     is measured against) and the week/month toggle (the month calendar is the
     only route to a day older than seven).
     `HistoryCalendar`'s intensity ramp was the last thing on this screen
     still painting the retired orange — it now ramps tint-green → lime →
     forest, with red still reserved for over-goal; it also returns bg and fg
     together instead of re-deriving the text colour by string-comparing the
     background, which broke silently the moment a value was edited.
     `.tracker-grid` is a NEW class rather than meshi-web's `.wgrid2`: the two
     cards stop being readable side by side around 900px, which is ABOVE the
     767.98px sidebar breakpoint, so reusing `.wgrid2` would have needed an
     unlayered override of a vendored rule (trap 1) instead of a new name.
     **`components/planner/` is now entirely free of hex/rgba literals** —
     all 13 files, including the four (`CoachPanel`, `AddToPlanDialog`,
     `DietChartPreview`, `PhotoCapture`) reachable from the other tabs; modal
     scrims use the `color-mix` on `--m-forest-2` pattern the landing's auth
     modal established.
     Verified: `tsc`, `next build` (69 routes) and `eslint` all clean with
     ZERO warnings. Driven in the browser at 1280 / 860 / 600 against seeded
     logs: ring arc resolves to `--m-forest` with a dash offset matching
     780/2000, macro fills are exactly lime/orange/plum-2, week bars are
     forest with lime for the selected day and `--m-red` for the over-goal
     one, the month ramp hits all four legend steps at the right thresholds,
     the two-up collapses to one column at 900 while the sidebar holds to
     767.98, the Plan tab's 1050px grid scrolls inside its own card rather
     than the page, and the new "Log now" row opens the sheet with **dinner**
     pre-selected. Fresh tab: zero console errors or warnings.
     **Not exercised:** actually saving a log through the sheet (the AI paths
     need a session and quota) and the Coach tab's generate calls.
   - ~~cart~~ (`w4a`) — **DONE, as a NEW `/cart` route**, and the one screen
     where the artboard was deliberately not followed on content. Read this
     before "finishing" it against w4a.

     **w4a draws a complete Instamart checkout that web cannot back.** Verified
     against the codebase, not assumed: there is no product catalogue (so no
     photos and no brands like "Fresho"/"Milky Mist"); `Ingredient.quantity` is
     free text ("½ cup", "1 ripe") so a −/+ STEPPER implies a unit that does
     not exist; delivery ADDRESSES live only inside the Swiggy MCP agent's
     `get_addresses`, which **Dead End 1** says rejects our web origin;
     `deliveryFee` and any tipping concept return **zero grep hits** in the
     whole repo, so the ₹49 delivery line and "Bo's tip jar" are pure
     invention; and there is no orders table and no platform reporting state
     back, so "Place order" and "Bo places & tracks this order for you" would
     be a button that cannot buy and a promise that cannot be kept. Building
     those is the same bug class the paywall already shipped once (₹2,990 /
     ₹399 against a real ₹749). **The user chose the honest version
     explicitly.**

     So the screen takes w4a's LAYOUT — item list + 336px summary rail — with
     only real data: ingredients from the same `mobile-handoff` BuyList /
     ActiveRecipe the mobile flow uses, mascot tiles instead of product photos
     (DESIGN.md's rule for ingredient-level tiles), INCLUDE/EXCLUDE rows
     instead of steppers (also the truer interaction — the real question is
     "do I already own this?"), a subtotal explicitly labelled an estimate
     with the note that the store settles prices and fees, and a rail that
     hands off rather than checks out. The Instamart card keeps a plain
     deeplink beside "Ask Bo to order" for the same reason `/m/buy/platform`
     does: Swiggy's OAuth can reject us for reasons the user cannot fix, and
     without the fallback there is no route to Instamart at all.

     Two knock-ons worth knowing: **`lib/pantry.ts` is new** — the pantry-staple
     heuristic was extracted from `/m/buy` so the two surfaces cannot diverge
     (a user deselecting "butter" on mobile and seeing it re-selected on
     desktop would reasonably call that a bug); it is still a keyword guess
     with no pantry table, so every row must stay togglable. And **"Groceries"
     finally joins the AppShell sidebar** — it was omitted only because it had
     no web route, which is now false. `.cart-rail` stacks below the list under
     1100px rather than hiding like `.chat-rail`, because this rail holds the
     total and the buy actions; hiding it would remove the point of the screen.
     `RecipeView`'s lime "Order · ₹X" now routes to `/cart` instead of straight
     to the agent, so the pantry pre-check happens BEFORE anything is ordered.

     Verified: `tsc` and `next build` clean (**70 routes** — `/cart` is the
     new one); eslint clean on every file except the pre-existing
     `set-state-in-effect` on `/m/buy`, confirmed identical via `git stash` to
     the untouched original. Driven at 1280/1000/600 with a seeded recipe: the
     pantry check correctly flags butter + garam masala and states the ₹60
     saving, deselecting chicken moves the total 390 → 210 with the chip, the
     skipped count and the strikethrough all staying consistent, and — the
     trap the BuyList note warns about — the store deeplinks contain **exactly
     the kept items with zero leakage** of the three deselected ones. The rail
     stacks full-width under 1100 with the CTA still visible and no horizontal
     scroll at any width. Fresh tab: zero console errors.
     **Not exercised:** the agent handoff itself (needs a session, and Dead
     End 1 means Instamart OAuth may reject the origin regardless).
   - ~~paywall/UpgradeDialog~~ (`w5a`) — **DONE, and it found three MORE live
     false claims** — the web dialog was in worse shape than the mobile paywall
     had been, because it never went through `lib/billing` at all and called
     the checkout endpoints directly:
     1. **"Pay ₹749/month via Razorpay" was wrong twice over.** The price was
        hardcoded, AND Razorpay is not monthly — `/api/billing/options` returns
        `interval: "one_time"` for it and `subscribe/razorpay/verify` grants
        exactly 31 days with nothing rescheduling it.
     2. **"Pay $9/month via Stripe" was hardcoded too**, and rendering both
        providers put ₹ and $ for the same plan side by side — the exact bug
        the mobile paywall had already fixed with `offersFor`.
     3. **"Cancel anytime. No hidden fees."** There is nothing to cancel on a
        one-time charge.
     All three now derive from `plan_prices`; the footer reads "One payment for
     31 days. Does not auto-renew." — verified against the LIVE API response
     (`74900 INR / one_time`), not assumed.
     **The artboard's numbers are stale and were NOT copied**: w5a draws
     "Yearly · ₹2,990" and "Monthly · ₹399" (neither exists in `plan_prices`),
     "7 days free" and a **"Start free week"** CTA — there is no trial, checkout
     charges immediately — and "All 4 models" when `lib/providers` has three.
     **`components/UpgradeDialog.tsx`'s Razorpay `theme.color` is off the
     retired orange** and onto `--m-forest`'s literal, which is the one
     DESIGN.md-allowlisted place a literal belongs (third-party iframe, no CSS
     custom properties). Checkout was the last user-facing surface still
     wearing the old brand. **`scripts/gen-resources.mjs` and `resources/*.png`
     deliberately still carry it** — flipping the generator without
     regenerating the PNGs leaves source and output disagreeing, which is worse
     than either state. Phase 10d does both as one task.
     **The paywall helpers now live in `lib/billing`** (`offersFor`,
     `intervalLabel`, `renewalNote`, `perMonth`, `PLAN_FEATURES`), shared with
     `app/(mobile)/m/paywall` — each encodes a correctness fix a paywall got
     wrong once, so duplicating them is how the two surfaces start quoting
     different terms for the same charge.

     **TRAP HIT — a THIRD instance of the `mm-bob` class of bug.**
     `.on-plum` / `.on-plum-dim` are defined ONLY in `app/(mobile)/m/mobile.css`,
     which `app/(web)` never imports. Using them on the plum pitch panel
     without redefining them would have left the text at meshi-b's
     `.t-body { color: var(--m-ink) }` — chocolate ink on plum, unreadable, and
     silently so. Web equivalents are now in globals.css's unlayered block
     (unlayered because meshi-b sets an explicit colour on `.t-body`/`.t-cap`,
     and globals.css is imported AFTER meshi-b so equal specificity wins on
     source order). **Before using any meshi class on web, confirm the WEB tree
     actually loads it** — grep `mobile.css` is not enough.

     **A second bug was introduced and caught during verification:** an inline
     `overflow: hidden` on the card beat `.paywall-card`'s `max-height` +
     `overflow: auto`, so on a short viewport the CTA was clipped out of reach.
     Removed; confirmed at 680×420 that the card scrolls and the CTA is
     reachable.
     Verified: `tsc`, `next build` (70 routes) and `eslint` clean with zero
     warnings. Rendered against the live billing API on a temporary,
     never-committed `/scratch-paywall` route (removed — `grep` confirms no
     scratch route remains): one offer not two, "One payment · ₹749",
     "Get meshi+ · ₹749", the correct non-renewal footer, BYOK as a real third
     row with working provider chips, stacking to one column at ≤720px, and
     contrast on the plum panel measured by compositing alpha over the
     background — **9.9:1** for the headline and features, **6.95:1** for the
     sub-copy, both above AA. Fresh tab: zero console errors.
     **Not exercised:** an actual purchase — Razorpay/Stripe checkout needs a
     session and real keys, which blocker 1 says production has never had.
   - ~~`components/cc/*`~~ — **DONE. All six reskinned; none deleted, because
     all six are still imported** (button ×5, status-pill ×6, chip ×3, card ×3,
     section and icon-badge ×1). `components/cc/` now greps **zero hex/rgba**.

     **A LIVE BUG was found and fixed in `chip.tsx`.** The active state emitted
     `class="chip active"`, and a bare `.active` rule exists in NO stylesheet
     the web tree loads — meshi-b's class is `.chip-active`. The selected chip
     rendered identical to the unselected ones, so the admin users page's
     Status and Platform filters both looked permanently unfiltered. **This is
     the same failure as the `chip-solid` bug the mobile inbox hit** — an
     invented class name is valid HTML that silently styles nothing. It went
     unnoticed because the only consumer passing `active` is the admin console,
     which per blocker 1 nobody has ever rendered. Verified fixed by measuring
     that the two states now differ (lime `.chip-active` vs card).

     **`status-pill.tsx` needed a real contrast fix, and the naive one was
     wrong.** The label is 10px, so AA wants 4.5:1. The old iOS colours on 10%
     tints failed in light mode (burnt 3.43, red 3.15, ink-soft 4.16). But
     darkening to each hue's dark sibling then failed in DARK mode — `--m-forest-2`
     and `--m-brown` are dark in BOTH themes, measuring 1.80 and 2.36 on a dark
     surface. The fix is uniform: **`hue 50% + --m-ink` on an 18% tint of the
     same hue**, which works because `--m-ink` is chocolate in light and cream
     in dark, so text lightness tracks the theme by construction. Measured
     across all 8 combinations — light 7.30 / 5.36 / 10.46 / 5.38, dark 6.03 /
     6.71 / 12.39 / 6.04. **Retuning these needs a re-measure in BOTH themes.**

     `button.tsx` keeps its sm/md/lg scale rather than becoming `.pill-primary`
     — that class is a 52px hero pill, wrong for a dense admin table — but
     takes meshi's chunky sticker press (translateY against a hard bottom
     shadow) in place of the old active-state scale transform, plus `--m-red`
     for destructive.
     `card.tsx` deliberately does NOT adopt meshi-b's `.card` class, because
     `.band-deep .card` re-scopes text tokens for the marketing bands and would
     drag landing behaviour into the admin tree; it takes the surface tokens
     only. `icon-badge.tsx` moves to the tint-green/forest pairing that
     `.tab-active .tab-ic` already uses.

     **`section.tsx` deliberately still names `--cc-accent`, and it must.** It
     is the one place the alias layer is load-bearing: `.band-deep` re-scopes
     `--cc-accent` to LIME on the forest and plum bands, because forest cannot
     be both the band and the accent on it. Hardcoding `--m-forest` would make
     the eyebrow invisible on two of the landing's four band types. **10e must
     move the band mechanism in globals.css to a scoped `--m-*`-named variable
     BEFORE deleting `--cc-*`** — this is not a stray alias to sweep up.

     Verified: `tsc`, `next build` (70 routes) and `eslint` on `components/cc/`
     all clean with zero findings. The 4 findings in admin/settings consumers
     are pre-existing — confirmed identical with the cc changes `git stash`ed.
     All six rendered with every variant on a temporary, never-committed
     `/scratch-cc` route (removed; `grep` confirms none remain), computed
     styles checked against the meshi tokens, and contrast measured in both
     themes. **Caught during this pass:** the icon-badge rewrite initially
     dropped its `<Icon />` render and would have shipped empty badges.
   **10c is complete.** The "every web page is phone-width inside a 1280px
   shell" gap that headlined this list is closed: the sidebar, the per-screen
   topbars, `.tracker-grid`, the chat and cart rails, and the paywall's two-up
   card all lay out for desktop now.

   Still WEB-ONLY-shaped, and worth naming so nobody assumes otherwise:
   `/settings`, `/favorites` and `/arena` were never converted to an artboard —
   there is no web board for them. They inherit the shell and the aliased
   palette, so they are on-brand, but they are not *designed*. The admin
   console is the same, plus it has never been rendered by anyone (blocker 1).
2. ~~**Phase 10d**~~ — **DONE.** Two halves:

   **a) The mascot motion kit.** `design/meshi-motion.css` is new and vendored
   from "Meshi Mascot Animations.dc.html" — 15 keyframes, per-move utilities,
   and a per-character idle class for all 13 mascots. It is a SEPARATE file
   because DESIGN.md requires `meshi-b.css` to stay a faithful copy of the
   design system's own file, and these keyframes come from a different design
   document. Both root layouts import it, so it is shared by construction.
   `lib/mascot-motion.ts` maps `MascotName` → idle class (plus a stagger
   helper), so callers ask for "the carrot's move" rather than remembering it
   is a 1.6s wiggle around a 50%/88% origin.

   **This consolidated a real divergence.** `mm-bob` was defined byte-identically
   in BOTH `globals.css` and `mobile.css`; `mm-ring`/`mm-blink` were mobile-only
   duplicates of the doc. Those are gone, replaced by the shared file. **`mm-dot`
   was worse — the same name animated two different ways depending on which tree
   you were in** (web: the doc's 11px hop; mobile: a 4px hop with an opacity
   fade, tuned for the 8px dots of Bo's thinking bubble). That is the `.row`
   mistake again. The mobile variant is now `mm-dot-soft`, local to `mobile.css`,
   with its one consumer updated; `mm-dot` means exactly one thing repo-wide.
   Landing-only compositions (`mm-twinkle`/`mm-poploop`/`mm-deliver`/`hiw-in`)
   deliberately stay in `globals.css` — they are not part of the mascot kit.

   Applied so far, deliberately sparingly: the paywall's mascot trio (three
   different moves, so it reads as characters not a wave) and the cart empty
   state. **Note a static `transform: rotate()` and an idle move cannot share
   an element** — every move animates `transform` and simply overwrites it. The
   paywall puts the tilt on a wrapper; do the same elsewhere.

   **b) The orange is gone from the entire repo.** Beyond the Razorpay
   `theme.color` already fixed in w5a: `scripts/gen-resources.mjs`, the `assets`
   npm script, and — **found during this pass, and live** — `public/manifest.json`,
   whose PWA `theme_color` was still `#ff6b35` and `background_color` still the
   Midnight Kitchen `#0f0f0f`. Both are now cream, matching
   `app/(mobile)/layout.tsx`'s `themeColor`.
   The generator also stopped drawing the letter **"C"**: the mark is Bo now,
   with path data copied verbatim from `components/mascots/BoBowl.tsx` so the
   icon and the in-app mascot cannot drift. `resources/*.png` were regenerated
   and committed in the same change — **they are build output; never change the
   generator without re-running it**, or source and output disagree.

   **One thing to decide (not a blocker):** the product NAME is split. The mobile
   layout titles itself "meshi — Crave & Create", the web layout and
   `public/manifest.json` still say "Crave & Create", and the design system is
   "meshi" throughout. The Razorpay descriptor now names BOTH deliberately —
   a statement line reading only "meshi" is an unrecognised descriptor and a
   chargeback risk — but a real rename is a product call, not a design cleanup,
   so nothing else was touched.
3. ~~**Phase 10e**~~ — **DONE. All of Phase 10 is now complete.** Two halves:

   **a) `--cc-*` is deleted.** `grep -rn -- '--cc-' app components` returns
   zero — verified as the LITERAL mechanical criterion, not just "no CSS
   variable references": the alias `:root` block, both `.band-deep`
   re-scoping blocks, and every historical comment mentioning the old prefix
   are gone or reworded. **A real prerequisite had to land first**: the
   landing's forest/plum bands were re-scoping `--cc-text-secondary` /
   `--cc-accent` etc. by ancestor selector so text and the accent stay legible
   on a saturated ground (forest cannot be both the band and the accent on
   it) — deleting the alias wholesale would have deleted that mechanism too,
   silently breaking the eyebrow and the closing CTA on two of the landing's
   four band types. It now has its own honestly-named, permanent tokens
   (`--band-text-secondary`, `--band-text-tertiary`, `--band-border-strong`,
   `--band-accent`, `--band-accent-hover`) — **not** part of the retired
   vocabulary, don't delete these in a future cleanup. `components/cc/
   section.tsx`'s eyebrow and `.btn-pill-primary`'s background/hover are the
   two live consumers; both verified in the browser resolving to `--m-lime` /
   `--m-forest-2` on the forest CTA and holding at `--m-forest` everywhere
   else, in both themes.

   The other ~800 call sites (36 files) were a straight mechanical rename —
   `var(--cc-accent)` → `var(--m-forest)`, etc. — using the exact 1:1 map that
   used to live in the deleted `:root` block. `--cc-radius-sm` had no `--m-*`
   equivalent (it was a bare `10px`); it had zero real consumers, so nothing
   to inline.

   **TRAP HIT, twice, both self-inflicted this pass.** First: a CSS comment
   containing a literal `--band-text-*/--band-accent` — meant as shorthand for
   "either token" — has a `*/` inside it, which is COMMENT-CLOSE in CSS. No
   nesting, no escaping. It silently ended the comment early and left prose
   as invalid CSS; build failed with a real syntax error, not just dead
   output. Second, worse: quoting an old Tailwind arbitrary-value class
   verbatim in prose in handoff.md and DESIGN.md got picked up by TAILWIND'S
   CONTENT SCANNER, which reads markdown and comments repo-wide, not just live
   JSX. It compiled the quoted strings into real utility rules; one of them
   held an ellipsis standing in for "some value", which is not valid CSS
   inside a custom-property reference, so that one was a hard, build-breaking
   parse error too — found only via a
   **genuinely fresh tab** (`fetch` with `cache: 'no-store'` on the actual
   served CSS chunk after an `rm -rf .next`), because Turbopack kept serving
   the last-good chunk over HMR and made the page look fine while the
   underlying build was broken. **When quoting an old class name in prose
   anywhere in this repo — code comments, handoff.md, DESIGN.md — never
   reproduce the bracket-arbitrary-value shape at all**, even inside
   backticks. Describe it in words instead. (This paragraph is written to its
   own rule; an earlier draft of it quoted the offending strings verbatim and
   became a third instance of the trap it documents.)

   **b) The CI hex/rgba gate is live** — `scripts/check-hex.mjs` +
   `.github/workflows/design-tokens.yml`, running on any PR touching
   `app/**`/`components/**`. Two exemption mechanisms, matching two different
   realities:
   - **Permanent, DESIGN.md-allowlisted literals** (Razorpay's `theme.color`,
     both Google Maps style-JSON files, the SVG data-URI marker pin, partner
     brand colours in `RecipeView`/`ConnectionsSection`/`AuthButton`, the one
     `themeColor` metadata field) get an inline `// hex-ok: <why>` or a
     `// hex-ok-start` … `// hex-ok-end` block marker, added to every one of
     these this pass.
   - **Real, temporary debt** — 90 lines across the screens Phase 10c never
     had an artboard for (admin console, `/favorites`, `/arena`, `/settings`
     + its three sections, `FavoriteButton`, `SwiggyExpiryBanner`,
     `UsageBadge`) — is recorded in `scripts/hex-baseline.json`. The gate
     won't newly fail on these, but the baseline is a ratchet: converting one
     of these files should shrink it, and `--write-baseline` must never be
     run to silence a genuinely new violation. **Verified the gate actually
     gates**: added a throwaway `#123456` to a tracked file, confirmed the
     script exits 1 and names the exact line, then removed it and confirmed a
     clean exit — this was tested behaviorally, not just written and trusted.

   Verified beyond the above: `tsc`, `next build` (70 routes) and `eslint`
   clean on every touched file, confirmed identical to the last commit via
   `git stash` (17 pre-existing findings, unchanged count). Fresh-tab console
   clean on `/`, `/m`, and `/m/restaurants` (the last shows the pre-existing,
   documented Maps-referrer-restriction error only). Dark mode spot-checked
   on the forest CTA — lime stays lime, text tracks `--m-forest-2`'s own
   per-theme value, no hardcoding needed. The 4.05:1 contrast on the STATS
   band descriptions and 1.7:1 on the "01/02/03" ghost numerals were
   double-checked against the last commit's source and are byte-identical
   pre-existing values from Phase 10c's original band design — not introduced
   here, and out of scope for a token-rename pass to silently "fix".

## The web redesign against the NEW design file (w6a–w9e)

**Read this before touching any web screen.** The design file was REPLACED, not
extended. `Meshi Redesign - Web.dc.html` no longer contains `w1b, w2a, w3a,
w3b, w4a, w4b, w5a` — the nine boards Phase 10c was built against. It now holds
15: `w1a, wLa, w6a, w7a/b/c, w8a–w8d, w9a–w9e`.

**Coverage, re-verified against the LIVE design file 2026-09-29** (not from
this file's own memory — the web design file has been replaced once already).
All 15 boards extracted from it: w1a + wLa → `/`; w6a → `/chat`; w8a → the
chat conversation rail; w8b → `/settings`; w8c → `/planner`; w8d → the Coach
tab; w9a → `/recipes`; w9b → `/recipes/[slug]/cook`; w9c → `/dine-out/go/[id]`;
w9d + w9e + w7c → `/dine-out`. **13 of 15 are shipped. No route-level screen is
missing.**

**w7a and w7b are NOT built, and until 2026-09-29 no reason had been recorded
anywhere** — every other skipped board had one, so this was a genuine hole in
the record rather than a documented call. It matters because the design file
labels **w7a "canonical dine-out"**: a SPLIT list + map with dropping mascot
pins. w7b is an editorial gallery with the map as a ribbon. `/dine-out` instead
toggles w9e's list against w7c's map, and its header comment documented
consolidating w9d/w9e/w7c while never mentioning w7a or w7b.

The decision is now written into `app/(web)/(app)/dine-out/page.tsx`'s header:
the toggle stands because both modes already collapse to one column below
~1100px (so a split is desktop-only), because w7a's distinctive mascot pins ARE
built (MeshiMap uses OverlayViewF with the real mascot components), and because
a split view forks the selection state rather than restyling it. **That is a
"smaller shipped answer", not a claim it beats w7a** — if the split is wanted,
w7a is the board and the map layer already exists.

Anything above that cites w2a
or w3a is describing a board that is gone; those codes now only name
already-shipped screens.

**`design/meshi-app.css` is new and load-bearing.** NONE of the new boards'
component classes existed anywhere in this repo — not in meshi-b.css,
meshi-web.css, globals.css, nor even mobile.css. `.dchip`, `.dpin`, `.ingr`,
`.utab`, `.xsw`, `.xrow`, `.xcell`, `.xmeal`, `.thr`, `.dnc`, `.rideo`, `.bkw`,
`.din-*` and the `din-*/rt-dash/bk-pop` keyframes are all vendored there, in a
separate file for the reason meshi-motion.css is one. Imported by
`app/(web)/layout.tsx` after meshi-web.css, unlayered.

**What was deliberately NOT vendored, and why it matters:** the ~66 CSS-only
state rules. The artboards are static HTML, so every interactive state runs on
a hidden `input.x-in` plus `:has(…:checked)`. React drives state for real, so
what is ported is the *rendered appearance* of each `:checked` branch as an
`.is-*` modifier the component applies. **If you reach for a `:has()` rule from
the artboard and cannot find it, that is why — use the modifier.** The
vocabulary is listed in that file's header. Also not ported: the `.win*` fake
browser chrome, and `.mlabel` (the real Google Map draws its own place labels;
a second invented set would be fabricated geography).

**A trap this pass hit twice, in both directions.** `.xhost` and `.svit/.svon`
went into markup before anyone noticed they are state hooks that were never
vendored — invented class names that are valid HTML and style nothing, exactly
like `chip-solid` and `class="chip active"`. There is now a mechanical check
worth re-running after any artboard port:

```bash
# every artboard-shaped class used in the app, vs what the web tree loads
grep -rhoE 'className="[^"]*"' app components | tr ' ' '\n' \
  | grep -oE '\b(x|d|ing|stp|thr|utab|bkw|sv|mp-|rideo|pseg|dseg|dchip|dpin|dnc|rcard|din-)[a-z0-9-]*' \
  | sort -u | while read c; do grep -q "\.$c" design/*.css app/globals.css || echo "UNDEFINED: .$c"; done
```

The only legitimate misses are `.ing-name` / `.ing-qty`, which are mobile-only
and used only in the mobile tree.

### New routes

| Route | Board | Notes |
|---|---|---|
| `/home` | none (w2a is gone) | Signed-in dashboard. `/` stays the landing; it used to redirect signed-in users to `/chat`, so the sidebar's "Home" pointed at a page that bounced them out. Composed from the system + the mobile home, NOT traced. |
| `/recipes` | w9a | The saved shelf. `FavoriteButton` already wrote favorites from chat; this is the missing surface. `/favorites` is now a redirect here. |
| `/recipes/[slug]/cook` | w9b | Tickable ingredients/steps, servings stepper. Slug resolves via the sessionStorage hand-off first, then the saved shelf — so it is NOT a durable permalink, and has a real not-found state. |
| `/dine-out` | w9e + w7c | ONE route, two view modes. w9d/w9e/w7c all print the same fake URL, so they are three treatments of one screen. |
| `/dine-out/go/[id]` | w9c | The most heavily trimmed screen in the project — see below. |

`/settings/notifications` is now a **redirect** onto `?tab=notifications`; it
was a full 952-line second copy of the notifications UI. It **forwards its query
string**, because `/api/swiggy/auth/callback` lands there with `?connected=1`.

### What these boards draw that is NOT built

The rule agreed for this work was honest data only, and it removed a lot:

- **Ride fares, and the whole booking flow.** w9c draws nine priced tiers, a
  "Confirm ride · ₹212", then a named driver, his rating, a plate, an OTP,
  "Arriving in 3 min", and "your 8:30 table is held". This app calls no rides
  API, cannot book a ride and cannot hold a table. Mobile 7h already made this
  call for fares. What IS real: the route, haversine distance, an approximate
  drive time labelled as such, and real Uber/Ola/Maps deeplinks.
- **Rapido** — no deeplink builder and no public scheme to write one against.
  A `.mp-rapido` style exists but nothing renders it. Same call as "Grok".
- **Match scores** (92%/84%/79%). Nothing computes dish↔restaurant similarity;
  Bo returns an ordered list, so rank is real and rank is shown.
- **Per-restaurant dish names and prices** — no platform gives us a menu.
- **w9a's editorial feed** ("monsoon dinners", "Show 24 more", four Collections
  cards with counts) — no catalogue, no collections model. The hero and grid are
  filled from the user's own shelf.
- **w9b's timer and hands-free mode**; **w9a's "cooked twice"**.
- **w8b's "₹2,990 · renews 14 Mar 2027"** — the real product is ₹749 once for
  31 days. Use `lib/billing`. This is the third time a paywall number in a
  design has been wrong.
- **w8a's "History synced · kept 90 days"** — the window is 3 days and
  localStorage does not sync. Both halves false.
- **Pantry state from "Tuesday's Instamart order"** — there is no order history;
  it is `lib/pantry.ts`'s keyword guess, and the copy says so. Do not reword it.

### Retention: three short-lived stores

`lib/history-store.ts` is a small `HistoryStore<T>` with prune-on-read (a timer
cannot run while the tab is closed, which is when most ageing happens; `list()`
writes the pruned set back, so it self-heals). Screens talk to the interface,
never to localStorage, so the agreed "Supabase later" swap stays free.

- `lib/conversation-history.ts` — Bo threads, **3 days**. This finally wires up
  what `lib/storage.ts`'s `ChatSession` block never did (zero callers); that
  dead code is deleted.
- `lib/grocery-history.ts` — **7 days**, and note the naming: it records what
  was **SENT** to a store, never "bought". No platform reports a completed
  order back. Every label says "sent". Do not "improve" this into a purchase
  history.
- Saved recipes stay untimed in `lib/storage.ts`'s favorites.

### Chat: the rail is now quick-action-triggered

The rail used to open itself whenever a reply happened to contain a recipe, so a
336px column appeared and vanished as you talked. It is closed by default and
opens on a quick-action chip under Bo's newest answer. Consequence:
`.chat-input-bar`'s 336px inset can no longer be a pure media query — the page
sets `.chat-has-rail` on the flex parent so the two cannot disagree.

Two real gaps closed alongside: the rail had **no restaurant branch** at all
(`latestData` could match a restaurantSuggestion and only the recipe path
rendered), and the topbar's new-chat button cleared `messages` without starting
a new THREAD, so the next reply overwrote the thread you were reading.

### The map: one implementation, and two blank-map bugs

`components/web/MeshiMap.tsx` is now the only Google Map in the web tree;
`RestaurantView` delegates to it through its existing `RestaurantMap` wrapper.
Every load-bearing piece is unchanged — same loader id (`crave-create-maps`; a
second id loads the script twice), `fitBounds`, `panTo`, the `gm_authFailure`
hook and both fallbacks. Pins are `OverlayViewF`, not `Marker` icons, so they
can use the real mascot components instead of copying path data into an SVG
data-URI (the `gen-resources.mjs` drift risk).

**Both bugs render a silent blank rectangle, which is why they lasted:**

1. Dropping the `apiKey &&` guard before mounting the loader. `useJsApiLoader`
   with an empty key does not error — it settles into a state that renders
   nothing. Guard restored.
2. **Pre-existing:** `gm_authFailure` works (invoke it and the Embed iframe
   takes over) but Google does not always call it. A referrer-restricted key on
   localhost logs `RefererNotAllowedMapError` and renders nothing. That is the
   state this project's key is in off its web domain (blocker 5), so it is what
   every developer sees. There is now a guard: if the container is still empty
   2.5s after load, fall back.

### Contrast: measure, and measure in BOTH themes

Two failures this pass introduced, both caught only by measuring:

- **Brand chips.** The boards pair every `.mp-*` ground with white text, as the
  brands do. At 13px/700 that is 2.55:1 on Swiggy orange and 2.80:1 on Ola
  green. The ground stays the brand's (that is what makes a chip
  recognisable); the ink moved. All seven now clear AA, worst case 4.59. The
  winning ink is **not uniform** — white stays correct on Uber and on the
  directions blue.
- **The dashboard's big kcal number.** `--m-forest` is 8.03:1 on light and
  **2.63:1** on dark. The obvious fix — `color-mix(--m-forest 50%, --m-ink)`,
  copying `status-pill.tsx` — made it **worse (1.51:1)**, because `--m-ink` is
  cream in dark so the mix lands on the card; status-pill works because its
  ground is a tint of its own hue, not the card. The real fix is
  `--figure-accent` in globals.css: forest on light, lime on dark. 8.03 / 7.5.
  **It is permanent** — deleting it drops that number back to 2.63:1.

### Verification notes for this work

`tsc`, `eslint`, `npm run check:hex` (still zero) and `next build` are clean;
**77 routes**. Two permissions are DENIED in the preview browser and both can
mask a broken granted path — the `/m/log` camera lesson:

- **Geolocation.** Both branches were exercised: signed-out renders "Set your
  location to get routes and rides" instead of dead buttons and hides the
  Nearest sort; the granted branch was checked behind a temporary, never-
  committed seeded location in UserContext.
- **Auth.** Chat, settings and the dashboard were driven behind a temporary,
  never-committed redirect bypass. `grep -rn "TEMP-VERIFY" app components lib`
  is clean; re-run it if you use the same technique.

**Still NOT exercised:** `NotificationsSection` renders "Sign in to manage
notifications" without a session, so its real `.xrow`/`.xsw` rows have never
been on screen — the styling CONTRACT was verified by mounting both states and
measuring (off: cream-2 track, knob at rest, detail `display:none`; on: lime
track, knob translated exactly 26px, lime 2.5px ring, tint-green icon), but the
behaviour behind the toggle still needs a real session. Same wall as blocker 1.

## Web features the mobile app was missing (2026-12-12, `feat/mobile-parity`)

Read screen by screen, web `app/(web)/(app)` against mobile `app/(mobile)/m`.

**Already on mobile, nothing to do:** Bo the agent (ordering switch, Approval
cards, task status, payment follow-through) and the Uber / Ola / Directions
links. The shell loads `/m` from the live site, so these reach the installed
app with a web deploy.

**Built on this branch:**

| Area | Web had, mobile did not | Where |
|---|---|---|
| Chat | Past chats (open, search, delete); "New chat" did nothing; try again; Bo-specific suggestions; Swiggy reconnect notice | `/m/chat` |
| Recipe | Cook mode (tick off steps and ingredients, have/need); 1-12 servings; correct scaling of 1/2, 1 1/2 and ½; add to plan; eat out instead; share; "I ate this" | `/m/recipe`, `/m/recipe/cook` |
| Restaurants | Working filters and sort, the full list (was cut to 5), saving a place. Invented sample places are gone, and so is "Open now": we have no opening hours | `/m/restaurants` |
| Groceries | "Recently sent" lists, 7 days | `/m/buy`, recorded on `/m/buy/platform` |
| Planner | Edit every meal of the week; ingredient links per dish | `/m/plan/week` |
| Diet chart | Adding it used to WIPE the saved week; it now fills gaps unless the user picks "Replace the week". Uses favourite cuisines and fetches ingredients | `/m/plan/diet-chart` |
| Tracker | Coach insights; editing goals; editing a logged meal; month history | `/m/plan`, `/m/plan/coach` |
| Account sync | Meals logged, edited or removed, and goals set on mobile, now go to the account | `lib/tracker.ts` |
| Home | What Bo noticed, recent chats, recently sent lists | `/m` |
| Saved | Search; opening a saved restaurant; "in Monday's plan" | `/m/saved` |
| Profile | Dark mode switch | `/m/profile` |

**Still to check with a signed-in account** (tested with stubbed replies only):
Bo's live chat replies, Coach insights, the diet chart, the Swiggy reconnect
notice and the account sync. Not yet run inside the iOS or Android shell.

**Left on web on purpose:** Arena (two models side by side). It is Pro-only and
nobody can buy Pro while `pro_upgrade` is off, so on mobile it would be a dead
end. Admin is web-only too.

## The mobile artboard audit — coverage by screen code

Phase 10b claimed "every mobile screen is built to its artboard", and that was
true as written but misleading: it counted the app's **16 routes**, not the
design's **44 artboards**. A code-by-code audit of the mobile design file
(9 flows, 44 boards) found **21 built, 4 partial, 12 not built** across the 37
codes that describe app screens. Where a gap had a recorded reason it is cited
below; four had none at all.

**Stale as of the pass right after this one — read "Six more artboards
closed" further down before trusting any status below.** 7a, 7b, 1l, 7c and
7d moved from not-built/wrong-tree to built; 7h moved from partial to done
(minus fares, which stay out on purpose). 7f has since been built too (mobile
`/m/settings/key`). This table is kept for the codes that are STILL gaps: 6a,
3a–3d/1i, 5a/7i, and 7e.

**How to redo this audit.** The artboard index is one command — extract
`dv-opt` ids and their `dv-olabel` text from the design file, and group them
by the enclosing `dv-turn` flow. Do not eyeball it against the route list;
that is exactly the error Phase 10b made.

### Not built, with the reason

| Code | Screen | Why |
|---|---|---|
| 6a | Splash (animated) | Only a STATIC splash exists (`scripts/gen-resources.mjs` → `resources/splash*.png`). The animated one is a native-shell asset and `ios/`/`android/` do not exist — blocker 4. |
| 3a–3d, 1i | Restaurant menu → cart → details → tracking → checkout | **The design file itself rules these out.** The note trailing 3d says dine-in 7h is the shipped path and restaurant in-app ordering 3a–3d "stays a future concept; grocery buy is Flow 4." Also needs an orders table, and Swiggy MCP rejects our origin (Dead End 1). |
| 1l | Streak & mascot unlocks | Was blocked on the mascot-unlock gamification question. `loggingStreak` already existed, so this was a product decision, not a data problem. |
| 7d | Bottom-up notification prompt | Deferred. Consequence: combined with 2c also missing, NOTHING in the mobile tree ever asked for notification permission. |
| 7f | BYOK key screen | **DONE** — built as mobile `/m/settings/key`. Was web-only (`components/UpgradeDialog.tsx`); the mobile screen shares the `lib/byok` storage and is the target the paywall CTA and chat 429 now route to. |
| 5a, 7i | Dark-mode Home, dark dish detail | Deferred with the rest of dark mode, which still has never had a deliberate review. |

### Not built, and NO reason was ever recorded

**7a (Meet Bo intro), 7b (Bo works with your apps), 2c (streak &
notifications opt-in), 6b (account hand-off loader).** Four consecutive Flow 1
boards. The deferred list above named only "Meet Bo intro" and silently
dropped the other three. 2c and 6b are now built (see below).

### Built, but in the WRONG TREE

**7c (notifications) and 7e (link accounts / MCP).** Both HAD this problem —
they existed only as routes in the **web** group under
`app/(web)/(app)/settings/`. BOTH are now closed: 7c is `/m/settings/notifications`
and 7e is `/m/settings/connections`. `/m/profile`
pushed at `/settings/notifications`, which crosses root-layout groups: a full
document load into the web shell, sidebar and all. The mobile artboards for
these were never built.

### Partial

**7h (dine-in).** `/m/restaurants` "Go there" mode has Directions plus a
single Uber deeplink. The artboard also has Ola, a drive/walk ETA split, and
per-ride fare cards. Fares need a rides API we do not call. But
`buildOlaDeepLink` **already exists in `lib/deeplinks.ts` and only the WEB
`components/RestaurantView.tsx` consumes it** — the mobile screen simply never
got it.

### Two live bugs the audit surfaced — NOW FIXED

**Both closed** by building the mobile 7f screen (`app/(mobile)/m/settings/key`)
and wiring the two entry points at it, exactly as the plan below anticipated:
"point the paywall's BYOK CTA at it and open it from chat's 429." They were
index item B7.

- **`/m/paywall`'s BYOK CTA was a dead end.** With no purchasable offer the
  button reads "Use my own key" and `start()` pushed to `/m/profile`, which has
  no key field. It now pushes to `/m/settings/key`. (The CTA itself only renders
  on native, where `canPurchase` is false — on web/localhost the paid path shows
  instead, so this branch is not reproducible in the browser; the change is the
  one-line `router.push` target in `start()`.)
- **`/m/chat` had NO rate-limit handling at all.** `/api/chat` returns 429 with
  "Daily limit reached. Add your API key to continue."; mobile's `useChat` was
  configured without `onResponse`/`onError`, so a free user hitting the cap saw
  *nothing happen*. It now (a) reads the stored key from `lib/byok` at mount and
  passes `provider`/`apiKey` in the request body — so a key set on the new
  screen (or on web) actually lifts the cap — and (b) routes a 429 to
  `/m/settings/key?from=chat`, which shows the "hit today's free limit" copy and
  bounces back to `/m/chat` once a key is saved. A BYOK 400 (invalid key) is
  deliberately NOT routed there, to avoid looping the user to a screen where
  their bad key already sits.

**Shared cleanup done alongside:** the BYOK localStorage slots
(`crave_byok_provider` / `crave_byok_key`) were re-declared inline in three
places (web chat, web arena, hand-cleared in UserContext). They now live once in
`lib/byok.ts` (`getStoredBYOK` / `saveBYOK` / `clearBYOK`); all four call sites
import from it. `npx tsc --noEmit`, `next build`, and `npm run check:hex` are
clean; route count is now **73** (`/m/settings/key` added).

## Onboarding rebuilt — 2b, 2a, 2c, 2d, 6b (and what NOT to reverse)

The flow went from 5 steps to **10**: welcome → **Meet Bo (7a)** →
**works-with-apps (7b)** → location → diet → **tastes** → goals →
**calories** → **streak** → sign-in, plus a post-sign-in loader. (This
paragraph originally said "to 8" — that was before 7a/7b were added right
after welcome; see "Six more artboards closed" below for those two.) Only
location→sign-in carry the progress bar; welcome and the 7a/7b intro pair sit
outside it, which is the artboards' own structure — 7a draws no pager and 7b
draws its own two-segment one.

**2a/2b were labelled "superseded by 4c/4b" and were still worth building.**
The design file's own note calls 2a/2b/2d "greyed-history". That is right
about the LAYOUT and wrong about the CONTENT: 2b carries cuisine tastes and
hard-no allergies, which 4b (diet restrictions) never covered, and 2a carries
a calorie-target readout that 4c has no equivalent of. They were added as new
steps ALONGSIDE 4b/4c on an explicit user decision — **not** as replacements.
Do not "clean this up" by deleting 4b/4c; that loses Halal/Keto/Pescatarian
and breaks the goal→`WeightGoal` mapping, which only has three values.

**Decisions that will look like omissions later:**

- **2d's Apple and Facebook buttons are deliberately NOT built.**
  `OAuthProvider` is typed `"google" | "github"`, there is no Apple Services
  ID in Supabase, and Facebook was never wired anywhere. Both would be dead
  controls — the same class of defect as the Restore button that drew an App
  Store rejection. 2d's COPY ("Save your seat at the table") is used, because
  it describes what has by then actually been collected. **If Apple sign-in is
  ever wanted it is a dashboard + type change first, not a UI change** — and
  note that offering any third-party sign-in makes Sign in with Apple an App
  Store requirement, so this is a real pre-launch item, not cosmetic.
- **Hard-no allergies merge into `dietaryPreferences`** (as `avoid <x>` tags)
  rather than getting their own field. That array is already threaded into
  every AI path as a strict "must respect" list — chat, coach, ingredients,
  diet-chart. A new field would have needed all of them changed to be worth
  anything. **Tastes deliberately do NOT go there**: they are preferences, not
  restrictions, and putting "loves ramen" into a strict-filter array corrupts
  it. `favoriteCuisines` is captured, persisted **and now wired**, via
  `lib/taste-prompt.ts`, into chat (web/mobile/arena) and both coach prompts.
  It is a deliberately SOFT signal that stays OUT of `dietaryPreferences` for
  the reason above — most of the sentence it generates is spent telling the
  model not to treat it as a filter, because the failure mode is over-applying
  it, not ignoring it. It is deliberately NOT used by `/api/ingredients`, which
  expands an already-chosen dish: a cuisine preference must not put lemongrass
  in a rajma recipe.

## Six more artboards closed — 7a, 7b, 7h fix, 1l, 7c, 7d

Second pass over the audit's gap list. All six verified live in the browser,
not just built — see the per-item notes for what that verification covered.

- **7a (Meet Bo) + 7b (works with your apps)** land in onboarding right after
  welcome, as their OWN beat — 7a draws no pager and 7b draws its own
  two-segment one in the artboards, so they are outside `BAR_STEPS`, not
  folded into the 7-segment run. 7a's "Ask me anything" field is a static
  artboard prop; tapping it routes to the real `/m/chat` rather than opening a
  keyboard on a dead input. 7b's five partner tiles use hex-ok'd brand colours
  (same allowlisted pattern as `ConnectionsSection`) and its closing line says
  "Connect accounts anytime in Settings" deliberately, not "connect now" —
  only Swiggy has any linking path at all, and it's blocked upstream (Dead
  End 1).
- **7h's gap is closed on `/m/restaurants`**, not as a new route — 7h's
  header, rating and distance badge were already in that card, and a second
  screen would have duplicated the selection state. Two additions: an Ola
  button beside Uber (`buildOlaDeepLink` already existed in `lib/deeplinks.ts`
  and only the WEB `RestaurantView` called it — this was an omission, not a
  decision), and a real haversine-derived drive/walk ETA chip labelled
  "approx". **Deliberately NOT built: per-ride fares and pickup ETAs.** Those
  need a rides API this app doesn't call; inventing them on a screen a user
  is deciding from would repeat the exact fabricated-data mistake the recipe
  carrot rating and the 4f stepper were both held back over.
- **1l (streak & mascot unlocks) is a new route**, `/m/plan/streak`, reached
  from both flame chips (Home header, Plan tab). The unlock ladder lives in
  `lib/mascot-unlocks.ts` — 12 produce mascots (Bo excluded; he's the app's
  face from first launch, not something to unlock), thresholds 1/3/5/7/10 from
  the artboard extended to 14/21/30/45/60/90/120 on the same widening curve.
  This answers the `.mascot-locked` product question the original handoff
  parked, in the narrowest way that stays honest: everything derives from
  `loggingStreak` and real meal logs, nothing new is persisted, so clearing
  logs correctly re-locks the shelf and there's no unlock state to drift out
  of sync. Verified at streak 0 (all locked, "0 of 12", zero-width progress)
  and streak 4 (Carrot + Leek unlocked, "2 of 12", progress bar at the
  hand-computed 50% toward Beet).
- **7c (notifications) now has a MOBILE screen** —
  `/m/settings/notifications` — wired to the same `push-client` /
  `whatsapp-client` / `notifications-client` the web settings page uses, not
  a reimplementation. The web route is NOT deleted; it's still the desktop
  surface and still owns the Swiggy connection block, which has no mobile
  artboard. `/m/profile`'s two links now point here instead of cross-loading
  into the web shell; its Swiggy chip still goes to
  `/settings?tab=connections` on purpose, since account linking (7e) still has
  no mobile screen. Verified signed-out (toggles disabled, "sign in first"
  banner, static nudge preview) — the signed-in push/WhatsApp toggle paths
  need a real Supabase session to exercise, same gap as blocker 1.
- **7d (bottom-up notification prompt)** is
  `components/mobile/NotificationPrompt.tsx`, mounted on Home. Deliberately
  narrower than "show it sometime": gated on signed-in AND push supported AND
  permission still `"default"` (re-prompting after a denial is impossible
  anyway) AND an actual streak (day 1 has nothing to protect — the artboard's
  own hook is "keep your streak alive") AND not already asked. It shares a
  seen-flag with onboarding's 2c step, which was fixed in the same pass: 2c's
  "Skip" and "Maybe later" previously called the SAME handler as the primary
  "Light the flame" button, so skipping still silently fired a real
  `enableWebPush()` because the toggle defaults on — a real bug, not
  something 7d introduced, caught while wiring the shared flag. Skip/maybe
  now take a separate path that persists nothing about push. Uses
  `.sheet-scrim`, which `mobile.css` already defined for exactly this
  (bottom sheet over a dimmed backdrop) but had zero consumers until now.
  Verified rendered (temporarily forced `show` to `true`, screenshotted,
  reverted — the real gate needs a signed-in session to reach naturally).

**New shared pieces from this pass:** `components/mobile/Switch.tsx` (the
token-only toggle onboarding's 2c introduced, now shared with 7c rather than
duplicated) and `lib/mascot-unlocks.ts` (the unlock ladder, so the shelf and
any future consumer of it cannot drift apart the way `mm-dot` once did).

**Not touched, and worth naming so it isn't assumed done:** 7e (link
accounts) still has no mobile screen — it's the other half of what `/m/profile`'s
Swiggy chip now points at on web. (7f BYOK key entry has since been built as
mobile `/m/settings/key` — see "Two live bugs the audit surfaced".) 3a–3d
restaurant ordering is still explicitly out of scope per the design file's own
note. Dark mode still has no deliberate review.

## Dark-mode mobile: measured findings

The "dark mode never reviewed" item was turned into DATA. `crave_theme=dark`,
mobile viewport, contrast measured on home / recipe / plan / paywall /
connections. `/m/settings/connections` (7e) is CLEAN in both themes (all ≥ AA)
because it was built token-only. The older screens are not. Three buckets:

**A. App-level failures — FIXED** (commit `fix(mobile): dark-mode contrast on
the app-level failures`):
- The `color: var(--m-forest)` inline on `.t-cap` LINKS (~3.2–3.99:1 on the
  dark ground, 7 sites) now uses a new `--figure-accent` token in `m/mobile.css`
  — forest on light, lime on dark, the mobile twin of web's globals.css token.
  Only TEXT uses were swapped; `.icon-btn` forest-on-tint was left. "See all"
  went 3.99 → 9.11 in dark.
- The recipe dietary-tag chips (the WORST at 1.35:1) now use
  `color-mix(<hue> 50%, var(--m-ink))` so the text tracks the theme — the
  status-pill pattern. Measured: lav tag 1.35 → 4.57 dark / 9.87 light; peach
  tag 4.37 → 6.98 dark / 6.08 light.

**B. Vendored meshi-b — a DESIGN-SYSTEM decision, do not silently touch:**
- `.badge-burnt` renders white on `--m-burnt` at **2.87:1**, and `.pill-lime`'s
  `--m-forest-2`-on-`--m-lime` is **4.43:1** (a hair under AA for its 14px/700
  label). Both are defined in `design/meshi-b.css`, which is the vendored
  design-system file BOTH trees share and which DESIGN.md requires to stay a
  faithful copy. Changing them is a call about the design system itself, not a
  mobile screen fix — and it would also move the web tree. Flag to the user;
  do not edit meshi-b to chase a mobile contrast number without that decision.

**C. Scanner false-positives — CORRECTED.** An earlier note here called
`.on-plum-faint` a ~1:1 measurement artifact. Half right: the naive scanner
did miss the plum ground. But composited onto the REAL plum it measured
**4.12:1 — a genuine fail, in both themes** (plum does not flip). Alpha raised
.55 → .62 in `m/mobile.css` (~4.8:1). Lesson: an artifact reading does not mean
the element passes — re-measure it properly before dismissing it.

### Full pass (2026-09-14): all 21 mobile routes, both themes

Method, so it can be re-run: each route loaded in a same-origin 375×812 iframe,
theme set via `crave_theme`, and every text element's colour composited onto
its full ancestor background stack ON A CANVAS (so alpha layers and
`color-mix()` resolve exactly). Calibrated first: it reproduced `.pill-lime` at
exactly 4.43. Onboarding was walked step by step via its primary CTA, stopping
before the OAuth button. **Blind spot:** text over photos (`<img>`, not a CSS
background) — the scanner cannot see image pixels; those rely on `.scrim-hero`.

**Root cause of nearly every app-level fail:** hues that stay DARK in dark mode
used as TEXT. meshi-b's dark block never redefines `--m-plum` or `--m-red` at
all, and only nudges forest-2/brown/burnt. Measured: plum on the lav tint
**1.35**, forest-2 **1.58**, brown **2.45**, forest **2.63**.

**Fix — theme-aware text tokens in `m/mobile.css`**, siblings of
`--figure-accent`: `--text-forest-2`, `--text-plum`, `--text-brown`,
`--text-burnt`, `--text-red`. The LIGHT value of each is exactly the original
token, so the designed light theme is byte-identical (verified: no light
regressions); only dark lifts toward `--m-ink`. Applied to TEXT only (~45 sites,
including colours passed as `ink` props — a form the first inventory missed).
Icons and chart fills keep raw hues (non-text needs 3:1; they pass). **New
mobile text should use these tokens, not raw `--m-plum`/`--m-forest-2`/…**

Also fixed: 7b's partner tiles (white on Swiggy/Zomato/Instacart measured
2.55/4.32/3.00 in both themes) now use near-black ink — the same call web's
`.mp-*` chips already made. `/m/settings/connections` was marked "clean" before
only because its connected-state rows never render signed out; its burnt text
is now tokenised too.

**Result:** zero app-level fails in dark on all 21 routes.

### Design-system fixes APPLIED (approved 2026-09-17)

- **Light `--m-ink-soft` `#8A6B47` → `#806342`, BOTH trees**, in the new
  `design/meshi-a11y.css` (imported right after meshi-b by the web layout, the
  mobile layout and `global-not-found.tsx`). Same hue/saturation, lightness −.03;
  worst light ground now 4.66 (was 4.13). Kept out of meshi-b so a re-vendor
  cannot revert it. **Selector trap documented in the file:** it is
  `:root:not([data-theme="dark"])`, not bare `:root` — meshi-b's dark block has
  equal specificity, so a later bare `:root` would paint this brown over DARK
  too. Verified dark still resolves `#C4A97E`. Both Google Maps style JSONs
  mirror the literal.
- **Mobile tab bar + `.pill-secondary` in dark** → `--figure-accent` (lime),
  2.63 → ~7.5, in `m/mobile.css`. Inactive `.tab` (a hardcoded `#A98F66` in
  meshi-b, 3.03 in light) now reads `--m-ink-soft`. **Trap:** the inactive rule
  is `.tab:not(.tab-active):not(.tab-bo)` — a bare later `.tab {color}` would
  repaint the ACTIVE tab grey in light, since meshi-b's `.tab-active` has equal
  specificity and loads first.
- Re-measured all 21 mobile routes + web routes in both themes: none of the
  fixed classes fail, and no remaining fail anywhere uses the new grey. Logged
  in DESIGN.md's decisions table.

### Still open — decisions, deliberately not changed

**B (expanded) — vendored meshi-b, moves web too if edited:**

| Class | Dark | Light | Where |
|---|---|---|---|
| ~~`.tab-active`, `.tab-bo`~~ | ~~2.63~~ | — | **FIXED on mobile** (see above) |
| ~~`.tab` inactive~~ | ~~4.49~~ | ~~3.03~~ | **FIXED on mobile** |
| `.pill-secondary` (forest) | **2.75–3.20 on WEB** | ok | **fixed on mobile only** — web still fails |
| `.badge-burnt` | **2.87** | 4.04 | home, recipe, restaurants |
| `.pill-lime` / `.chip-active` / lime `.chip-tag` | 4.43 | 4.43 | everywhere, both trees |
| ~~`.t-cap` / `.t-micro` (`--m-ink-soft`)~~ | ok | ~~4.13–4.26~~ | **FIXED, both trees** |

### Web tree: dark mode — FIXED except the decisions below (2026-09-17)

**Correction first.** The 2026-09-14 mobile commit and this file both said
icons "keep raw hues — non-text needs 3:1 and they pass". **That was false** —
nobody had measured an icon. Forest on the dark card is 2.63, plum 1.35: both
fail 3:1. The scanner now measures `currentColor` SVGs against 3:1, and icons
got the same tokens as text.

**What was done.** Web got its own copy of the text tokens (globals.css,
unlayered, next to `--figure-accent`), and a guarded script moved every
text/icon use of a dark hue — `color`/`ink` style keys and `text-` utility
classes — onto them in BOTH trees: 137 sites. Plus: dark overrides for
meshi-web's `.snav-active` and web `.pill-secondary`; the sidebar initials
avatar; BottomNav's active item (2.75 → 7.84, the 600px layout); landing brand
letter tiles → near-black ink; and `--band-accent-text`, a TEXT-only twin of
`--band-accent`, because `--band-accent` is also `.btn-pill-primary`'s
BACKGROUND and must not turn lime in dark. Section eyebrows read the new one.

**TRAP — lime grounds. The swap caused two real regressions, caught only by
measuring:** a text token is LIME in dark, so on a lime background it vanishes.
The script guarded against a lime `background` in the same style object, but
the lime came from a PARENT element or a CSS class: `/m/buy/confirmed`'s
stepper tick (lime circle set on the wrapper, 1.00:1) and the landing's
`.hiw-badge` icon (lime disc from globals.css). Both reverted to raw
`--m-forest-2` with a comment; now 4.43 dark / 6.22 light. Every swapped site
was then checked against every stylesheet class with a lime background
(`.pill-lime .chip-active .chip-tag .progress-lime .xsw .xbtn-l .step-seg
.hiw-bar .hiw-badge .ing-add`) — none remain. **Rule: text tokens for text and
icons on card/cream/tint grounds; raw hues on lime grounds and for all
backgrounds.**

**Also caught:** the landing's feature card said "Four models, one buddy" —
the same false claim the earlier audit removed from the stats band. Now
"Three".

**Still open — decisions:**
- ~~**The landing's forest bands in dark**~~ — **FIXED 2026-09-24.** The
  GROUND was the problem, not the text: meshi-b lightens `--m-forest` for dark
  (it is primarily an action colour there), which lifted the ground under
  everything on the band. `.band-forest` now takes `--band-forest-bg`, defined
  in dark only as `--m-forest-2` cut 75/25 with the dark app background —
  still unmistakably forest, with the headroom back. Measured on the real
  page, all three bands, every text node and icon (27 elements): **zero
  failures in dark**, and every value beats the LIGHT band's own (lime 5.48 vs
  4.43, tertiary 4.76 vs 4.05, secondary 7.01 vs 5.80, body 9.52 vs 7.70).
  Light deliberately untouched — see below.
  **No screenshot:** the landing's `whileInView` sections start at opacity 0
  and capture as a void in this harness (Dead End 2), so this is verified by
  measurement, not by eye.
- ~~**The forest band in LIGHT**~~ — **FIXED 2026-09-24**, two tokens:
  `--band-text-tertiary` 62% → **70%** on-deep (4.04 → 4.71 light, and 5.53 in
  dark), and a new eyebrow value of **90% lime + 10% on-deep** (4.43 → 4.68
  light, 5.72 dark) — still lime, just off the pure hue. `--band-accent` stays
  PURE lime deliberately: it is also `.btn-pill-primary`'s BACKGROUND, and the
  large display words beside the eyebrow already clear their 3:1.
  **LAYERING TRAP, hit and fixed during this change:** the eyebrow value was
  first written into the `.band-deep` block inside `@layer`, where the
  UNLAYERED `.band-deep` rule further down silently beat it — dead code that
  measured as no change. Band token values must go in the unlayered rule. This
  is the same trap as `.side`, `.t-micro` and `.chat-input-bar` before it.
  Verified on the real page: all 4 deep bands (forest ×3 + plum), 35 elements
  per theme, text and icons — **zero band failures in either theme**.
- **Brand marks, both themes — now the ONLY thing left on the landing:**
  Zomato's red wordmark on the plum strip 2.44;
  the WhatsApp glyph (white on WhatsApp green) 1.98 on `/m/settings/notifications`.
  Brand-guideline territory, so flagged rather than recoloured.
- ~~`.badge-burnt` / lime pills~~ — **FIXED 2026-09-24.** Lime grounds
  (`.pill-lime`, `.chip-active`, `.chip-tag`, `.xbtn-l`, `.ing-add`) keep the
  lime, but in DARK their text cuts `--m-forest-2` 80/20 with the dark
  background: 4.43 → **5.20** (light untouched at 6.22). `.badge-burnt` needed
  the ground moved — cream is already the lightest text — so its two usages
  switched to the EXISTING `.badge-brown` variant (2.87 dark / 4.04 light →
  **5.12 / 7.82**), which needs no design-system override at all. **Do not use
  `.badge-burnt`**; it still fails in both themes wherever it is used.
  Verified: 22 lime/badge elements per theme, zero dark failures.
- ~~**Light burnt small text 3.61**~~ — **FIXED 2026-10-08** (approved). Light
  `--text-burnt` is now `color-mix(burnt 75%, ink)` = `#A35315` in BOTH
  `app/globals.css` and `m/mobile.css`, the same pattern as light
  `--text-red`. Measured on the real pages: "Order again?", ₹₹₹, streak
  number + M/S + flame, profile "saved" stat — 4.64 light (all on peach, the
  lowest ground), dark unchanged at 5.80. Backgrounds keep raw `--m-burnt`.
- **Not rendered:** signed-in web screens (chat, settings, admin, home) and
  text over photos. Their swaps were verified by reading each site's ground in
  code, which is weaker than measuring.

#### Original finding (kept for the numbers)

The earlier claim that the web screens were "measured in both themes" does not
survive the compositing scanner. First web scan, signed out, so only `/`,
`/recipes`, `/dine-out`, `/cart`, `/planner` and the 404 actually render
(`/home`, `/chat`, `/arena`, `/settings`, `/admin` redirect to the landing).
Failing in DARK:

| What | Dark | Where |
|---|---|---|
| Sidebar active nav `.snav-active` + initials avatar (forest on dark tint) | **2.45** | every app screen |
| `.t-cap` forest captions ("connected") | **2.63** | landing |
| Web `.pill-secondary` ("Sign in", "Take the tour") | **2.75–3.20** | landing |
| Forest bands: lime accent/headline/eyebrow on dark-mode forest | **2.85** | landing ×4 bands |
| Forest-band secondary text (`--band-text-secondary`) | **2.92** (4.04 light) | landing |
| Forest eyebrows ("See it in action") on the dark ground | **2.86–3.20** | landing |
| White letters on Swiggy/Instacart brand tiles | **2.55 / 3.00** (both themes) | landing integrations |
| Zomato red wordmark on the plum strip | **2.44** (both themes) | landing |

Cause is the same as mobile: forest used as text or as a band ground, and
meshi-b's dark `--m-forest` (`#2E7A48`) is lighter, which sinks lime ON it. The
mobile fix pattern (`--figure-accent` for forest text; brand tiles → the
near-black ink `.mp-*` chips already use) transfers directly. The forest bands
need their own decision: the band ground itself goes lighter in dark.
**Not attempted:** the signed-in web screens (chat, settings, admin, home)
need a real session.

**Light-theme burnt text (app-level, but it changes the DESIGNED look):**
`--m-burnt` as small text on cream/peach measures **3.61** in light — "Order
again?", streak M/S, the ₹₹₹ chip, the "S" tile, onboarding's step circles and
"1,580 kcal". Pre-existing, not a regression. Since every site now reads
`--text-burnt`, the fix is ONE token value (e.g. a darker burnt in light) — but
it alters the artboard colour, so it waits for a yes.

## What's actually next

**SUPERSEDED (2026-10-08): the live to-do list is the consolidated index at
the top of this file,** after the "Next, in order" list in "Since Bo shipped".

Everything below this line is HISTORICAL context from the Phase 10 era. It is
still accurate about what it describes, but it is NOT the live to-do list — the
index at the top of the file is.

**Phase 10 is complete, and the hex debt baseline is at ZERO.** The screens
that had no web artboard — admin console, `/favorites`, `/arena`, `/settings`
+ its three sections, and `FavoriteButton` / `SwiggyExpiryBanner` /
`UsageBadge` — were converted by extending the system rather than copying a
design, using one consistent semantic mapping (forest = active, burnt = warn,
red = error, plum = info; see DESIGN.md). `scripts/hex-baseline.json` is now
an empty ratchet: a non-empty one is a regression.

**Two real bugs surfaced during that conversion, both invisible until the
tokens forced the question:**

- **The landing's entire FAQ was pinned to a literal Midnight Kitchen ink
  (`#1c1917`) in BOTH themes.** In dark mode that measured **1.04:1** against
  the dark background — the whole section was effectively invisible, and had
  been since the light-first flip. Now 11.42:1 light / 13.85:1 dark.
- **The admin dashboard's KPI tiles built their tint by string-appending a hex
  alpha pair** (`` `${iconColor}18` ``). That only parses when the value is a
  literal hex — the DAU card already passed `var(--m-forest)`, producing
  invalid CSS, so that tile rendered with no background at all. Switched to
  `color-mix`, which works for both.

**A later pass fixed three wLa mismatches that had survived all of 10c** —
display weights at 600/500 instead of 800, the legacy `.btn-pill-*` instead of
meshi's pills, and a 48px nav where wLa is 76px. **These were caught by eye,
not by the verification process**, which had only ever checked that tokens
resolved and contrast passed. Trap 10 explains what to diff instead. If you
convert another screen, compare the artboard's literal `font:` declarations
and button classes, not just its colours.

The real blocker remains **Phase 5 — production cutover**, which needs the env
vars listed at the top of this file. Nothing in Phase 10 unblocks it.

## Landing marketing claims — audited, both were false

The forest STATS band's two unchecked values were audited against the code.
Neither survived, and both are now capability facts instead:

- **"50+ cuisines Bo speaks" was fabricated.** There is no cuisine list of any
  size in this repo; the only cuisine cardinality anywhere is
  `MAX_CUISINES = 6` in `lib/taste-prompt.ts`. Same class as the "4 AI models …
  & Grok" claim already caught and corrected. Now **"Worldwide / Recipes, any
  cuisine"**, which the FAQ and the at-a-glance band already state honestly.
- **"<10s to a full recipe" was unverifiable AND contradicted by the code** —
  `/api/chat` sets `maxDuration = 30` and `/api/ingredients` 45, so we were
  advertising a latency ceiling a third of what we provision. Now
  **"1 reply / Recipe + cart"**, describing the output shape rather than speed.

The other two tiles were checked and LEFT ALONE: "3 AI models" matches
`lib/providers.ts` exactly (gemini/openai/anthropic, no Grok), and "1-tap
grocery checkout" describes the built cart/agent flow.

`STATS` now carries a comment block documenting why each value is checkable, in
the same style as `AT_A_GLANCE` — so this cannot silently regress.

**One judgement call left open:** "1-tap Grocery checkout — Bo carts & orders
for you". "Carts" is true; "**orders**" leans on order PLACEMENT, which on web
cannot complete (no orders table, and Dead End 1 means Instamart OAuth can
reject us). Pre-existing and arguably fair for the mobile agent flow, so it was
flagged rather than changed.

Three things worth doing before more UI:

- **A real-device pass on `/m/log`** — still outstanding, but much smaller than
  it was. The viewfinder's logic is now exercised and a fatal bug in it is
  fixed (see the `/m/log` section above); what hardware still has to settle is
  the real permission prompt, whether `facingMode: "environment"` actually
  picks the rear camera, photo orientation/EXIF on a portrait shot, and iOS
  Safari's real autoplay behaviour.

  **It cannot be done from this repo alone, and the reason is worth knowing:**
  `getUserMedia` requires a secure context, so a phone pointed at this Mac's
  LAN address over plain http will refuse regardless of permissions. `ios/` and
  `android/` do not exist either (blocker 4), so there is no native shell to
  test in. The two workable routes:

  ```bash
  # A. HTTPS dev server — phone on the same Wi-Fi, no tunnel, no account
  npx next dev --experimental-https
  # then browse https://<this-mac-LAN-IP>:3000/m/log and accept the warning
  ```

  Or **B**, an HTTPS tunnel (ngrok et al.) — note that exposes the dev server
  publicly, so prefer A on a trusted network.
- ~~**A deliberate dark-mode review**~~ — **DONE for app-level code** on web
  (w6a–w9e) and all 21 mobile routes. Only the design-system decisions remain
  (see "Dark-mode mobile: measured findings").
- **Exercise the new screens with a real session.** `/m/settings/notifications`
  (7c) was verified signed-OUT only — the push toggle, the WhatsApp enrol +
  JOIN + poll loop, and the test-send buttons all need a real Supabase
  session, which is the same wall as blocker 1. 7d's prompt likewise only
  ever rendered via a forced flag, never through its real gate.

Method reminder: extract the flow's artboards from the mockup and build from
the markup. The Flow 3 rebuild used
`sed -n '<start>,<end>p' meshi-mobile.html` to cut a flow out, then split it on
`<div class="dv-opt" id=` to get one file per artboard — cheap, and it keeps
the 190KB file out of context. Flow line offsets are found with
`grep -n 'dv-tname' meshi-mobile.html`.

Two things that can happen in parallel and unblock more than they cost:

- ~~Seed an admin~~ **DONE 2026-12-13, and the console works live** ("Since Bo
  shipped", item 5). Original note: seed `user_profiles.role = 'admin'` (SQL in "Blocked on you" §1 — NOT
  the `ADMIN_EMAIL` env var, which is the migration path and puts your email in
  the client bundle if you also set the public twin). Until then the entire
  admin console built in Phases 7–8 has never been seen rendered — only
  verified through API responses and the redirect. That is the largest
  untested surface in this branch.
- **Add `com.cravecreate.app://auth/callback`** to Supabase redirect URLs. It
  costs a minute and de-risks the single highest-risk unverified path in the
  whole project (native sign-in), which otherwise surfaces at TestFlight after
  the IAP work.

The branch is pushed, so review can start whenever you want — it touches auth,
payments, the database and the entire mobile UI, and is worth a read before it
merges.
