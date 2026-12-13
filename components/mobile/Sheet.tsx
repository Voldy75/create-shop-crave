"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Bottom sheet. Render it only while open. Goes through a portal because the
 * chat screen sits in a transformed container, which would trap a fixed child.
 */
export function Sheet({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { close.current(); return; }
      if (e.key !== "Tab" || !box.current) return;
      // Keep Tab inside the sheet.
      const items = box.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input, select");
      const first = items[0], last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === box.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="sheet-scrim" onClick={onClose}>
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="dlsheet scroll"
        style={{ maxHeight: "88dvh", outline: "none" }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="dlhandle" style={{ flex: "none" }} />
        <div className="hstack" style={{ gap: 10, flex: "none" }}>
          <div className="vstack grow" style={{ gap: 1, minWidth: 0 }}>
            <span className="t-h1">{title}</span>
            {sub && <span className="t-cap">{sub}</span>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" style={{ flex: "none" }}>
            <X width={18} height={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
