import Link from "next/link";
import { LegalPage } from "@/components/legal";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = { title: "Refund policy" };

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund policy"
      intro="Simple rules: no surprise charges, and your money back when it's fair."
      updated="5 December 2026"
      sections={[
        { title: "Free plan and trial", body: `The Free plan and the ${TRIAL_DAYS}-day trial cost nothing, and we never ask for a card to start them. A trial never turns into a payment by itself.` },
        { title: "Paying for a plan", body: "Paid plans are activated after you pay by bank transfer. You pay only for the period you chose, in Moroccan dirhams. There are no setup fees and no fees per guest." },
        {
          title: "When you get money back",
          body: [
            "If you ask within 14 days of your first payment for a plan, we refund it in full, even if you used it.",
            "If you stop a plan later, it stays active until the end of the period you paid for and is not renewed. Months not yet started are refunded.",
            "If RiadPass is unavailable for more than 3 days in a row during a paid period, we refund that period on request.",
            "If we charge you by mistake, we refund it in full.",
          ],
        },
        { title: "How to ask", body: <p>Use the <Link href="/contact?topic=billing">contact form</Link>, choosing “Plans and payment”, with the name of your business. Refunds are sent by bank transfer to the account that paid, usually within 14 days.</p> },
        { title: "Deleting your account", body: "Deleting your business account stops all future payments. Ask for any refund due before you delete it, so we can still find your payment." },
      ]}
    />
  );
}
