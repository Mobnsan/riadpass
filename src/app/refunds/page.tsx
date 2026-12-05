import Link from "next/link";
import { LegalPage } from "@/components/legal";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = { title: "Refund policy" };

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund policy"
      intro="How payments and cancelling work, so nothing is a surprise."
      updated="5 December 2026"
      sections={[
        { title: "Free plan and trial", body: `The Free plan and the ${TRIAL_DAYS}-day trial cost nothing, and we never ask for a card to start them. A trial never turns into a payment by itself: when it ends, the account goes back to the Free plan.` },
        { title: "Paying for a plan", body: "Paid plans are activated only after you choose to pay, by bank transfer. You pay for the period you chose, in Moroccan dirhams. There are no setup fees and no fees per guest." },
        { title: "No refunds", body: "Payments are not refundable, including for periods you don't fully use. Use the free trial to make sure RiadPass suits you before you pay." },
        { title: "Cancelling", body: "You can stop a paid plan at any time. It stays active until the end of the period you paid for and is not renewed. Your account then continues on the Free plan." },
        { title: "Your legal rights", body: "This policy does not remove any right that Moroccan law gives you and that cannot be waived." },
        { title: "Questions about a payment", body: <p>Use the <Link href="/contact?topic=billing">contact form</Link> and choose “Plans and payment”.</p> },
      ]}
    />
  );
}
