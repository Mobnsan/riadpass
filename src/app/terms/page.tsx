import Link from "next/link";
import { LegalPage } from "@/components/legal";
import { BUSINESS } from "@/lib/business";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";

export const metadata = { title: "Terms of service" };

export default function TermsPage() {
  const paid = PLANS.filter((p) => p.monthlyPriceMad > 0);
  return (
    <LegalPage
      title="Terms of service"
      intro="The rules for accommodation providers and their staff using RiadPass."
      updated="6 December 2026"
      sections={[
        { title: "Who we are", body: `RiadPass is built and run by ${BUSINESS.legalName}, a small team in Marrakech, Morocco. In these terms, “we” means ${BUSINESS.legalName}.` },
        { title: "The service", body: "RiadPass lets hotels, riads, guest houses and furnished rentals in Morocco collect their guests' official individual guest forms online, review them, and prepare their declarations to the authorities (the STDN file and printable police bulletins)." },
        {
          title: "Who can use it",
          body: "RiadPass is for businesses. You must be at least 18 years old and allowed to act for the business to create an account. Staff accounts are created by a manager of the business, who must make sure each receptionist is at least 18 or allowed to work by law.",
        },
        { title: "Accounts", body: "Each business is responsible for the staff accounts it creates and for keeping passwords and Google accounts secure. Managers decide who has access and can remove it at any time. Tell us at once if you think someone used your account without permission." },
        {
          title: "Plans, prices and trial",
          body: (
            <>
              <p>The Free plan costs nothing, for one property, with no time limit. Paid plans are priced per month for the business, in Moroccan dirhams, never per guest: {paid.map((p) => `${p.name} ${p.monthlyPriceMad} MAD`).join(", ")}. There is no setup fee. If VAT applies, it is shown on the invoice before you pay.</p>
              <p>Each business can try a paid plan free for {TRIAL_DAYS} days, once, with no card. When the trial ends, nothing is charged: the account simply continues on the Free plan until you choose to pay. Card payment is not available yet; paid plans are activated after a bank transfer.</p>
              <p>We will tell managers at least 30 days before any price increase, and the new price applies only from your next period.</p>
            </>
          ),
        },
        {
          title: "Cancelling",
          body: <p>You can stop a paid plan at any time; it stays active until the end of the period you paid for and is not renewed. Payments are not refundable. See the <Link href="/refunds">refund policy</Link>.</p>,
        },
        {
          title: "Your responsibilities",
          body: [
            "Check every guest form against the guest's real identity document before confirming it.",
            "Make your declarations to the authorities on time. RiadPass prepares the information, but the legal obligation to declare stays with the property.",
            "Use guest data only to meet your legal obligations, and never share links or QR codes in a way that lets strangers submit forms in your name.",
            "Keep the information about your property true. Do not use RiadPass to publish reviews or claims about other businesses.",
          ],
        },
        { title: "Guest data", body: "You remain the data controller for your guests. RiadPass processes their data only to provide the service, as described in the privacy policy, and deletes guest forms one year after departure." },
        { title: "Availability", body: "We work to keep RiadPass available at all times, but cannot promise it will never be interrupted. Keep a way to register guests on paper in case of an outage." },
        { title: "Acceptable use", body: "Do not try to access another business's data, overload or test the security of the service without our written agreement, or use it for anything other than registering your guests." },
        { title: "Liability", body: "RiadPass is provided with care, but we are not liable for fines or losses that come from information entered incorrectly, forms not checked, or declarations not made. Nothing in these terms limits liability that cannot be limited under Moroccan law." },
        {
          title: "Ending the contract",
          body: "You can delete your business account at any time from the Account page; this deletes its data at once. We may suspend an account that breaks these terms or stays unpaid after the trial on a paid plan, after warning the manager, and we will let you download your data first unless the law forbids it.",
        },
        { title: "Changes", body: "We may update these terms. We will show the new date at the top of this page and tell managers about important changes when they sign in." },
        { title: "Law and contact", body: <p>These terms are governed by Moroccan law, and the courts of Marrakech have jurisdiction. Questions: use the <Link href="/contact">contact form</Link>.</p> },
      ]}
    />
  );
}
