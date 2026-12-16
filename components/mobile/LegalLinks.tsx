"use client";

import { isNative, openOutside } from "@/lib/native-bridge";

const PAGES = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

/**
 * Privacy and Terms live in the web tree, which has no way back to /m. In the
 * app they open in the system browser sheet; in a browser, in a new tab.
 */
export function LegalLinks() {
  return (
    <span>
      {PAGES.map(({ href, label }, i) => (
        <span key={href}>
          {i > 0 && " and "}
          <a
            href={href}
            target="_blank"
            rel="noopener"
            style={{ color: "var(--figure-accent)", fontWeight: 700 }}
            onClick={(e) => {
              if (!isNative()) return;
              e.preventDefault();
              void openOutside(new URL(href, window.location.origin).href);
            }}
          >
            {label}
          </a>
        </span>
      ))}
    </span>
  );
}
