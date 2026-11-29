import Link from "next/link";
import { Icon, type IconName, Logo } from "@/components/icons";

const SLIDES = [
  { src: "/photos/terrace-night.jpg", alt: "Riad roof terrace at dusk facing the Koutoubia minaret" },
  { src: "/photos/courtyard-pool.jpg", alt: "Riad courtyard with a turquoise pool" },
  { src: "/photos/zellige-pool.jpg", alt: "Zellige tiles around a riad pool" },
];

const TRUST: { icon: IconName; text: string }[] = [
  { icon: "lock", text: "ID photos never stored" },
  { icon: "user", text: "Guests in 4 languages" },
  { icon: "pin", text: "Made in Marrakech" },
];

export function AuthShell({ mode, eyebrow, title, intro, children }: { mode: "login" | "signup"; eyebrow: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <div className="au">
      <section className="au-visual" aria-label="RiadPass">
        <div className="au-arch">
          <div className="au-slides">
            {SLIDES.map((s, i) => (
              <img key={s.src} src={s.src} alt={i === 0 ? s.alt : ""} style={{ animationDelay: `${i * 6}s` }} />
            ))}
          </div>
          <div className="au-shade" />
        </div>
        <div className="au-top">
          <Link href="/" className="no-underline" aria-label="RiadPass home"><Logo variant="light" /></Link>
        </div>
        <div className="au-story">
          <span className="au-eyebrow">Riads · Dars · Maisons d&apos;hôtes</span>
          <p className="au-headline">Every guest, declared by morning.</p>
          <ul className="au-trust">
            {TRUST.map((t) => (
              <li key={t.text}><Icon name={t.icon} className="ico-s" />{t.text}</li>
            ))}
          </ul>
        </div>
      </section>

      <main className="au-sheet">
        <div className="au-panel">
          <nav className="au-switch" aria-label="Log in or create an account">
            <Link href="/login" aria-current={mode === "login" ? "page" : undefined}>Log in</Link>
            <Link href="/signup" aria-current={mode === "signup" ? "page" : undefined}>Create account</Link>
            <span className="au-switch-pill" data-mode={mode} aria-hidden="true" />
          </nav>
          <header className="flex flex-col gap-1.5">
            <span className="au-eyebrow au-eyebrow-dark">{eyebrow}</span>
            <h1 className="au-title">{title}</h1>
            <p className="text-[14.5px] leading-relaxed muted">{intro}</p>
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}

export function GoogleDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-[12px] muted" aria-hidden="true">
      <span className="h-px flex-1 bg-[var(--line)]" />
      {label}
      <span className="h-px flex-1 bg-[var(--line)]" />
    </div>
  );
}
