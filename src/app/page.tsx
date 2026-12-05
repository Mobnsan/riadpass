import Link from "next/link";
import { LEGAL_LINKS } from "@/components/legal";
import { Icon, Logo } from "@/components/icons";
import { PlanPrice } from "@/components/plans";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";

const STEPS = [
  { photo: "/photos/terrace-lounge.jpg", title: "Send a link or show the QR", body: "Paste the link into your usual WhatsApp welcome message, or print the QR code for reception." },
  { photo: "/photos/courtyard-pool.jpg", title: "Guests check in from anywhere", body: "They scan their passport or CNIE, add companions and sign on screen. About 3 minutes each." },
  { photo: "/photos/zellige-pool.jpg", title: "You confirm and declare", body: "Compare with the real document, confirm, and get everything ready for the daily STDN declaration." },
];

export default function HomePage() {
  return (
    <div className="site">
      <nav className="site-nav mx-auto flex max-w-[1160px] items-center gap-3 px-4 py-5 sm:px-6">
        <Logo />
        <div className="ms-auto flex gap-2">
          <Link href="#pricing" className="btn btn-ghost nav-wide">Pricing</Link>
          <Link href="/login" className="btn btn-ghost">Log in</Link>
          <Link href="/signup" className="btn btn-dark">Start free</Link>
        </div>
      </nav>

      <section className="mx-auto max-w-[1160px] px-4 pb-10 sm:px-6">
        <div className="pcard min-h-[520px] rounded-[32px] sm:min-h-[580px]">
          <img src="/photos/terrace-night.jpg" alt="Riad roof terrace at dusk facing the Koutoubia minaret" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(10,12,8,.8) 0%, rgba(10,12,8,.45) 55%, rgba(10,12,8,.1) 100%)" }} />
          <div className="relative flex min-h-[520px] max-w-[560px] flex-col justify-center gap-5 p-7 sm:min-h-[580px] sm:p-14">
            <span className="photo-pill self-start">For riads and guest houses in Morocco</span>
            <h1 className="text-[38px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[54px]">The fiche de police, filled in by your guests.</h1>
            <p className="max-w-[440px] text-[16px] opacity-90 sm:text-[17px]">Guests scan their passport on their phone and sign. You check, confirm, and keep everything ready for STDN each morning.</p>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/signup" className="btn btn-lg" style={{ borderColor: "#fff" }}>Create your free account</Link>
              <Link href="/c/demo-reception-qr-zitoun" className="btn btn-lg" style={{ background: "rgba(255,255,255,.16)", borderColor: "rgba(255,255,255,.3)", color: "#fff" }}>Try the guest check-in</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6">
        <h2 className="mb-7 max-w-[520px] text-[30px] font-semibold leading-tight tracking-[-0.03em] sm:text-[38px]">Three steps, no paperwork at the desk</h2>
        <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
          {STEPS.map((s, i) => (
            <div key={s.title} className="flex flex-col gap-3.5">
              <div className="pcard h-[260px]">
                <img src={s.photo} alt="" />
                <div className="shade" />
                <span className="photo-pill absolute left-3.5 top-3.5">{i + 1}</span>
                <span className="absolute bottom-4 left-5 right-5 text-[17px] font-medium">{s.title}</span>
              </div>
              <p className="text-[13px] muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center gap-10 rounded-[32px] bg-[var(--green)] p-8 text-white sm:p-12">
          <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3.5">
            <span className="photo-pill self-start" style={{ background: "rgba(255,255,255,.14)" }}>Privacy first</span>
            <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] sm:text-[34px]">We never keep a photo of anyone&apos;s passport</h2>
            <p className="opacity-80">The ID is read on the guest&apos;s own phone. Only the fields of the official form and the signature are saved, and each riad only ever sees its own guests.</p>
          </div>
          <div className="grid min-w-0 flex-[1_1_300px] grid-cols-2 gap-3">
            {[["0", "ID photos stored"], ["1 yr", "then deleted"], ["4", "guest languages"], ["1", "click for the STDN file"]].map(([v, l]) => (
              <div key={l} className="rounded-[22px] bg-white/10 p-4"><div className="text-[28px] font-semibold">{v}</div><div className="text-[13px] opacity-80">{l}</div></div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-[1160px] scroll-mt-6 px-4 py-10 sm:px-6">
        <h2 className="max-w-[560px] text-[30px] font-semibold leading-tight tracking-[-0.03em] sm:text-[38px]">Simple plans, unlimited guest forms</h2>
        <p className="mb-7 mt-2 max-w-[560px] text-[15px] muted">Pay for the properties you run, never per guest. Paid plans start with a {TRIAL_DAYS}-day free trial, no card needed.</p>
        <div className="plan-grid">
          {PLANS.map((plan) => (
            <div key={plan.code} className={`plan-card ${plan.code === "pro" ? "is-featured" : ""}`}>
              <span className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-semibold">{plan.name}</span>
                {plan.code === "pro" && <span className="pill s-to_review">Popular</span>}
              </span>
              <PlanPrice plan={plan} />
              <span className="text-[13px] muted">{plan.tagline}</span>
              <ul className="flex flex-1 flex-col gap-1.5 text-[13px]">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2"><Icon name="check" className="ico-s mt-[2px] flex-none text-[var(--green)]" />{f}</li>
                ))}
              </ul>
              <Link href="/signup" className={`btn btn-block ${plan.code === "pro" ? "btn-p" : ""}`}>{plan.monthlyPriceMad ? "Start free trial" : "Start free"}</Link>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-10 rounded-t-[32px] bg-[var(--ink)] py-10 text-[13.5px] text-[#B5B7AE]">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-5 px-4 sm:px-6">
          <Logo variant="light" className="text-white" />
          <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2">{LEGAL_LINKS.map((l) => <Link key={l.href} href={l.href} style={{ color: "#F2F1ED" }}>{l.label}</Link>)}<Link href="/login" style={{ color: "#F2F1ED" }}>Log in</Link></nav>
          <span>Made in Marrakech</span>
        </div>
      </footer>
    </div>
  );
}
