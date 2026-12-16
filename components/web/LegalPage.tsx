import Link from "next/link";
import { BoBowl } from "@/components/mascots";
import { GRIEVANCE_EMAIL } from "@/lib/bo/notice";

export interface LegalSection {
  title: string;
  body?: React.ReactNode;
  items?: React.ReactNode[];
}

/** Public text pages: privacy, terms, account deletion. No sign-in needed. */
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: React.ReactNode; sections: LegalSection[] }) {
  return (
    <div style={{ minHeight: "100dvh", background: "var(--m-cream)", color: "var(--m-ink)" }}>
      <header style={{ padding: "20px clamp(20px, 5vw, 34px)", borderBottom: "1px solid var(--m-ink-faint)", background: "var(--m-card)" }}>
        <Link href="/" className="side-logo" style={{ padding: 0, margin: 0, textDecoration: "none", width: "fit-content" }}>
          <BoBowl width={36} height={36} aria-hidden />
          meshi
        </Link>
      </header>
      <main className="vstack" style={{ gap: 28, maxWidth: 720, margin: "0 auto", padding: "40px 20px 72px" }}>
        <div className="vstack" style={{ gap: 10 }}>
          <h1 className="t-d1" style={{ margin: 0 }}>{title}</h1>
          <span className="t-cap">Last updated {updated}</span>
          <p className="t-body" style={{ margin: 0 }}>{intro}</p>
        </div>
        {sections.map((s) => (
          <section key={s.title} className="vstack" style={{ gap: 8 }}>
            <h2 className="t-h1" style={{ margin: 0 }}>{s.title}</h2>
            {s.body && <p className="t-body" style={{ margin: 0 }}>{s.body}</p>}
            {s.items && (
              <ul className="vstack" style={{ gap: 8, margin: 0, paddingLeft: 20, listStyle: "disc" }}>
                {s.items.map((item, i) => <li key={i} className="t-body">{item}</li>)}
              </ul>
            )}
          </section>
        ))}
        <nav className="hstack" aria-label="Legal" style={{ gap: 18, flexWrap: "wrap", paddingTop: 20, borderTop: "1px solid var(--m-ink-faint)" }}>
          <LegalLink href="/privacy">Privacy</LegalLink>
          <LegalLink href="/terms">Terms</LegalLink>
          <LegalLink href="/delete-account">Delete your account</LegalLink>
        </nav>
      </main>
    </div>
  );
}

export function LegalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} style={{ color: "var(--figure-accent)", fontWeight: 700 }}>{children}</Link>;
}

/** The address for privacy questions and complaints, or where else to ask when it is not set. */
export function ContactEmail() {
  if (!GRIEVANCE_EMAIL) return <>the contact address on our store listing</>;
  return <a href={`mailto:${GRIEVANCE_EMAIL}`} style={{ color: "var(--figure-accent)", fontWeight: 700 }}>{GRIEVANCE_EMAIL}</a>;
}
