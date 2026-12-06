import Link from "next/link";
import { LegalFooter, SiteNav } from "@/components/legal";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="min-h-screen" style={{ background: "var(--paper)" }}>
      <SiteNav />
      <main className="mx-auto flex max-w-[640px] flex-col gap-4 px-4 py-16 sm:px-6">
        <p className="text-[12px] font-semibold uppercase tracking-[0.18em]" style={{ color: "#86662a" }}>Error 404</p>
        <h1 className="text-[32px] font-semibold tracking-[-0.03em]">This page doesn&apos;t exist.</h1>
        <p className="muted">The address may be mistyped, or the page has moved. Guests: open the full check-in link the riad sent you, or scan the QR code at reception.</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/" className="btn btn-p">Go to the home page</Link>
          <Link href="/login" className="btn">Staff log in</Link>
        </div>
      </main>
      <LegalFooter />
    </div>
  );
}
