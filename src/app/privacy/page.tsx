import { LegalPage } from "@/components/legal";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy and data protection"
      intro="What we store, why, for how long, and your rights under Law 09-08."
      updated="28 November 2026"
      sections={[
        {
          title: "Guests: what we store",
          body: "Only the fields of the official individual guest form: name, sex, date and place of birth, nationality, residence, document type and number, dates of stay, number of children, occupation, purpose of stay, how the stay was booked, and the signature. We never store a photo of an ID card or passport: it is read on the guest's phone and discarded.",
        },
        { title: "Why", body: "Moroccan law requires accommodation providers to record every guest and to declare stays to the authorities (STDN). That is the only use of guest data." },
        { title: "How long", body: "Guest forms are kept for one year after departure, then deleted." },
        { title: "Who is responsible", body: "The riad or guest house is the data controller for its guests. RiadPass processes guest data on its behalf and only on its instructions." },
        {
          title: "Staff accounts and Google sign-in",
          body: [
            "For staff we store a name, email address, role, and either a password (stored only as a one-way hash) or a link to a Google account.",
            "When a manager signs in with Google, RiadPass receives only their Google account ID, name and email address, and the fact that Google has verified that email. We ask for nothing else: no contacts, files, calendar or other Google data.",
            "We use this information only to let that person sign in to RiadPass. It is not shared, sold, used for advertising, or used to train any AI model.",
            "A manager can disconnect Google at any time from their account page, which deletes the link to their Google account. They can also remove RiadPass's access at myaccount.google.com.",
          ],
        },
        { title: "Cookies", body: "RiadPass uses one cookie to keep staff signed in, and a short-lived one during Google sign-in. There are no advertising or tracking cookies." },
        { title: "Your rights", body: "Under Law 09-08 you can ask to see, correct or object to the use of your data. Guests can ask at the riad's reception; staff can ask their manager." },
      ]}
    />
  );
}
