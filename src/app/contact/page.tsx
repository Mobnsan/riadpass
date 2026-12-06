import Link from "next/link";
import { LegalFooter, SiteNav } from "@/components/legal";
import { currentUser } from "@/lib/auth";
import { BUSINESS, phoneHref } from "@/lib/business";
import { isSupportTopic, SUPPORT_TOPICS } from "@/lib/privacy";
import { ContactForm } from "./ContactForm";

export const metadata = { title: "Contact" };
export const dynamic = "force-dynamic";

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const [{ topic }, user] = await Promise.all([searchParams, currentUser()]);
  return (
    <div className="site">
      <SiteNav />
      <main className="mx-auto grid max-w-[1160px] gap-8 px-4 pb-12 sm:px-6 md:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-3">
          <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em] sm:text-[42px]">Contact RiadPass</h1>
          <p className="muted">Questions, payment, or a request about your personal data: write to us here and we answer by email.</p>
          <ul className="flex flex-col gap-2 text-[14.5px]">
            <li><b>Guests:</b> for your guest form, ask the reception of the place you stayed first. They are responsible for it, and we help them answer.</li>
            <li><b>Managers:</b> you can delete your business account yourself on the Account page.</li>
            <li><b>Data requests</b> are free. We may ask you to prove who you are before we share or delete anything.</li>
          </ul>
          {BUSINESS.phone && (
            <p className="text-[14px]">Phone and WhatsApp: <a href={phoneHref(BUSINESS.phone)} dir="ltr" className="font-medium">{BUSINESS.phone}</a></p>
          )}
          <p className="text-[13.5px] muted">See also the <Link href="/privacy#rights">privacy policy</Link> and the <Link href="/refunds">refund policy</Link>.</p>
        </div>
        <ContactForm
          topics={Object.entries(SUPPORT_TOPICS)}
          topic={isSupportTopic(topic) ? topic : "question"}
          name={user?.name ?? ""}
          email={user?.email ?? ""}
        />
      </main>
      <LegalFooter />
    </div>
  );
}
