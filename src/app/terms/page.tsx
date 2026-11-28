import { LegalPage } from "@/components/legal";

export const metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      intro="The rules for accommodation providers and their staff using RiadPass."
      updated="28 November 2026"
      sections={[
        { title: "The service", body: "RiadPass lets hotels, riads, guest houses and furnished rentals in Morocco collect their guests' official individual guest forms online, review them, and prepare their declarations to the authorities." },
        { title: "Accounts", body: "Each property is responsible for the staff accounts it creates and for keeping passwords and Google accounts secure. Managers decide who has access and can remove it at any time." },
        {
          title: "Your responsibilities",
          body: [
            "Check every guest form against the guest's real identity document before confirming it.",
            "Make your declarations to the authorities on time. RiadPass prepares the information but the legal obligation to declare stays with the property.",
            "Use guest data only to meet your legal obligations, and never share links or QR codes in a way that lets strangers submit forms in your name.",
          ],
        },
        { title: "Guest data", body: "You remain the data controller for your guests. RiadPass processes their data only to provide the service, as described in the privacy policy, and deletes it at the end of the retention period." },
        { title: "Availability", body: "We work to keep RiadPass available at all times, but cannot guarantee it will never be interrupted. Keep a way to register guests on paper in case of an outage." },
        { title: "Acceptable use", body: "Do not attempt to access another property's data, overload the service, or use it for anything other than registering your guests." },
        { title: "Changes", body: "We may update these terms. We will show the new date at the top of this page and tell managers about important changes when they sign in." },
        { title: "Law", body: "These terms are governed by Moroccan law." },
      ]}
    />
  );
}
