import Link from "next/link";
import { Logo } from "@/components/icons";

export type LegalSection = { title: string; body: string | string[] };

export function LegalPage({ title, intro, updated, sections }: { title: string; intro: string; updated: string; sections: LegalSection[] }) {
  return (
    <div className="site">
      <nav className="mx-auto flex max-w-[1160px] items-center gap-3 px-4 py-5 sm:px-6">
        <Link href="/" className="no-underline" style={{ color: "var(--ink)" }}><Logo /></Link>
        <div className="ms-auto flex gap-1">
          <Link href="/privacy" className="btn btn-ghost">Privacy</Link>
          <Link href="/terms" className="btn btn-ghost">Terms</Link>
        </div>
      </nav>
      <main className="mx-auto max-w-[1160px] px-4 pb-16 sm:px-6">
        <div className="mb-9 rounded-[32px] bg-[var(--green)] px-7 py-10 text-white sm:px-12">
          <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em] sm:text-[42px]">{title}</h1>
          <p className="mt-2 max-w-[560px] opacity-80">{intro}</p>
          <p className="mt-4 text-[13px] opacity-70">Last updated {updated}</p>
        </div>
        <article className="flex max-w-[680px] flex-col gap-3.5 text-[15px] leading-[1.75] text-[#3A3C35]">
          {sections.map((s) => (
            <section key={s.title}>
              <h2 className="mt-3 text-[20px] font-semibold tracking-[-0.015em] text-[var(--ink)]">{s.title}</h2>
              {Array.isArray(s.body) ? (
                <ul className="list-disc ps-5">{s.body.map((line) => <li key={line}>{line}</li>)}</ul>
              ) : (
                <p>{s.body}</p>
              )}
            </section>
          ))}
        </article>
      </main>
    </div>
  );
}
