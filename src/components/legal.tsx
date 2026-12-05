import Link from "next/link";
import { Logo } from "@/components/icons";

export type LegalSection = { title: string; body: React.ReactNode | string[]; id?: string };

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refunds", label: "Refunds" },
  { href: "/cookies", label: "Cookies" },
  { href: "/legal", label: "Legal notice" },
  { href: "/contact", label: "Contact" },
] as const;

export function SiteNav() {
  return (
    <nav className="mx-auto flex max-w-[1160px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-5 sm:px-6" aria-label="Main">
      <Link href="/" className="no-underline" style={{ color: "var(--ink)" }} aria-label="RiadPass home"><Logo /></Link>
      <div className="ms-auto flex gap-1">
        <Link href="/privacy" className="btn btn-ghost btn-sm">Privacy</Link>
        <Link href="/terms" className="btn btn-ghost btn-sm">Terms</Link>
        <Link href="/contact" className="btn btn-ghost btn-sm">Contact</Link>
      </div>
    </nav>
  );
}

export function LegalFooter() {
  return (
    <footer className="mx-auto max-w-[1160px] border-t px-4 py-6 text-[13px] muted sm:px-6" style={{ borderColor: "var(--line)" }}>
      <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
        {LEGAL_LINKS.map((l) => <Link key={l.href} href={l.href} className="legal-link">{l.label}</Link>)}
      </nav>
    </footer>
  );
}

export function LegalPage({ title, intro, updated, sections, children }: { title: string; intro: string; updated?: string; sections: LegalSection[]; children?: React.ReactNode }) {
  return (
    <div className="site">
      <SiteNav />
      <main className="mx-auto max-w-[1160px] px-4 pb-12 sm:px-6">
        <div className="mb-9 rounded-[32px] bg-[var(--green)] px-7 py-10 text-white sm:px-12">
          <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em] sm:text-[42px]">{title}</h1>
          <p className="mt-2 max-w-[560px] opacity-90">{intro}</p>
          {updated && <p className="mt-4 text-[13px] opacity-85">Last updated {updated}</p>}
        </div>
        {children}
        <article className="legal-body flex max-w-[720px] flex-col gap-3.5 text-[15px] leading-[1.75]">
          {sections.map((s) => (
            <section key={s.title} id={s.id}>
              <h2 className="mt-3 text-[20px] font-semibold tracking-[-0.015em] text-[var(--ink)]">{s.title}</h2>
              {Array.isArray(s.body) ? (
                <ul className="list-disc ps-5">{s.body.map((line) => <li key={line}>{line}</li>)}</ul>
              ) : typeof s.body === "string" ? (
                <p>{s.body}</p>
              ) : (
                s.body
              )}
            </section>
          ))}
        </article>
      </main>
      <LegalFooter />
    </div>
  );
}
