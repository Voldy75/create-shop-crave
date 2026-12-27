import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor config for the Crave & Create mobile shell.
 *
 * Remote-URL mode: the native app loads the deployed mobile web frontend. The
 * App Router app can't static-export cleanly, so we point at a live URL instead
 * of bundling static assets. Web changes ship without a store re-review.
 *
 * `CAP_SERVER_URL` lets dev point at a LAN/dev server (e.g.
 * http://192.168.x.x:3000/m) for live-reload during development.
 */

/**
 * ⚠️  THIS URL IS FROZEN INTO EVERY INSTALLED APP, FOREVER.
 *
 * A pinned alias you promote to deliberately is safer than one that follows
 * every production deploy: with an auto-advancing alias, any bad
 * web deploy instantly bricks every installed app, and there is no store
 * rollback for content the binary fetches at runtime. With a pinned alias, the
 * same incident is a 30-second re-point.
 *
 * Changing it is free right now and IMPOSSIBLE after the first binary ships,
 * because old installs keep requesting whatever URL was compiled into them.
 *
 * Decision (2026-12-27): the app loads the main production address, so every
 * merge to main reaches installed apps at once. To change that, add a separate
 * alias in Vercel, promote to it on purpose, and build with CAP_PROD_URL set to
 * it — before the first store build, since old installs keep their URL.
 */
const PROD_URL =
  process.env.CAP_PROD_URL ?? "https://create-shop-crave.vercel.app/m";

const SERVER_URL = process.env.CAP_SERVER_URL || PROD_URL;

const config: CapacitorConfig = {
  appId: "com.cravecreate.app",
  appName: "Crave & Create",
  webDir: "public", // unused in remote-URL mode, but required by the schema
  server: {
    url: SERVER_URL,
    cleartext: false,
    /**
     * Domains the WebView may navigate to WITHOUT bouncing to an external
     * browser. Keep this list exact.
     *
     * A wildcard like "*.vercel.app" let the WebView navigate to ANY Vercel
     * deployment on the internet — a link in AI-generated content could have
     * silently loaded a stranger's site inside our authenticated shell.
     *
     * Note that Google OAuth deliberately is NOT here: Google refuses to render
     * its consent screen inside an embedded WebView (`disallowed_useragent`),
     * so that flow must open in the system browser via @capacitor/browser. See
     * lib/native-auth.ts.
     */
    allowNavigation: [
      "create-shop-crave.vercel.app",
      "mcp.swiggy.com",
      "lxaaclelfhjmqrhdqzxp.supabase.co",
    ],
  },
  // No ios.contentInset: every /m page already pads for the notch and home
  // indicator with env(safe-area-inset-*), so "always" counted it twice.
  plugins: {
    // iOS shrinks the app above the keyboard by default; Android needs this once
    // the app is drawn edge to edge (below), or the keyboard covers the chat box.
    Keyboard: { resizeOnFullScreen: true },
  },
  android: {
    allowMixedContent: false,
    // Android 15+ draws apps behind the status and navigation bars; this keeps
    // the page between them. Capacitor 8 makes "auto" the default.
    adjustMarginsForEdgeToEdge: "auto",
  },
};

export default config;
