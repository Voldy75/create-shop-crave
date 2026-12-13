import { Minus, Plus } from "lucide-react";

/** 1 to 12 people, the same range as web cook mode. */
export function ServingsStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const btn: React.CSSProperties = { width: 38, height: 38 };
  return (
    <div className="hstack" style={{ gap: 8 }}>
      <span className="t-cap">Serves</span>
      <button className="icon-btn" style={{ ...btn, opacity: value <= 1 ? 0.4 : 1 }} disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label="Fewer servings"><Minus width={16} height={16} /></button>
      <span className="t-h2" style={{ minWidth: 20, textAlign: "center" }} aria-live="polite">{value}</span>
      <button className="icon-btn" style={{ ...btn, opacity: value >= 12 ? 0.4 : 1 }} disabled={value >= 12} onClick={() => onChange(value + 1)} aria-label="More servings"><Plus width={16} height={16} /></button>
    </div>
  );
}
