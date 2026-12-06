import Link from "next/link";
import { LegalPage } from "@/components/legal";
import { SUBPROCESSORS } from "@/lib/business";

export const metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="What RiadPass stores, why, who can see it, how long we keep it, and how to use your rights under Moroccan Law 09-08 and, for European visitors, the GDPR."
      updated="6 December 2026"
      sections={[
        {
          title: "Who is responsible",
          body: (
            <>
              <p>For guest forms, the riad, hotel or guest house you stay at is the data controller: it is the one the law obliges to record its guests. RiadPass is its processor and handles the forms only on its instructions.</p>
              <p>For staff accounts, visits to this website and messages sent to us, the RiadPass team is responsible. RiadPass is run by a small group of friends in Marrakech and is not a registered company yet; see the <Link href="/legal">legal notice</Link>. You can reach us through the <Link href="/contact">contact form</Link>.</p>
            </>
          ),
        },
        {
          title: "Guests: what we store",
          body: (
            <>
              <p>Only the fields of the official individual guest form (bulletin individuel de logement): name, sex, date and place of birth, nationality, country of residence and address, document type and number, dates of stay, room, number of accompanying children, occupation, purpose of stay, how the stay was booked, the signature and the time of the sworn statement.</p>
              <p>We never store a photo of an ID card or passport. When a guest scans a document, it is read on their own phone, the text is filled into the form, and the image is discarded. We also keep a one-way hash of the network address that sent the form, to stop abuse, and the language the guest chose.</p>
              <p>Children under 18 do not fill in a form of their own: the adult guest gives their number on the form, as the official form asks.</p>
            </>
          ),
        },
        {
          title: "Why, and on what legal basis",
          body: [
            "Guest forms: to meet the legal obligation of accommodation providers in Morocco to record each guest and declare stays to the authorities (STDN and police bulletins). They are not used for marketing, profiling or anything else.",
            "Staff accounts: to provide the service the business signed up for (performance of the contract), and to keep it secure (legitimate interest).",
            "Codes sent by email: to confirm that an email address belongs to the person using it and to let them reset their password.",
            "Messages to us: to answer them.",
          ],
        },
        {
          title: "Staff accounts",
          body: [
            "We store the person's name, email address, role, interface language, which properties they can open, and either a password (stored only as a one-way bcrypt hash) or a link to their Google or Facebook account.",
            "With Google sign-in, RiadPass receives only the Google account ID, name and email address, and whether Google has verified that email. We ask for nothing else: no contacts, files, calendar or other Google data. This information is used only to sign the person in, and is never sold, shared for advertising, or used to train AI models. A manager can disconnect Google on their account page, and anyone can remove RiadPass's access at myaccount.google.com.",
            "With Facebook login, RiadPass receives only the Facebook account ID, name and email address. We ask for nothing else: no friends, posts or photos. It is used only to sign the person in. A manager can disconnect Facebook on their account page, and anyone can remove RiadPass in their Facebook settings under Apps and websites.",
            "For security we keep a log of important actions in each account (for example who confirmed or changed a guest form), and a record of signed-in devices so people can sign them out.",
          ],
        },
        {
          title: "Who can see the data",
          body: (
            <>
              <p>Guest forms can be seen only by the staff of the property the guest stayed at. Each business&apos;s data is kept apart by the database itself. RiadPass staff look at an account only to give support when asked, or when the law requires it.</p>
              <p>We use these service providers, each bound to protect the data and to use it only for us:</p>
              <div className="legal-scroll">
                <table className="legal-table">
                  <thead><tr><th scope="col">Provider</th><th scope="col">What for</th><th scope="col">Where</th></tr></thead>
                  <tbody>
                    {SUBPROCESSORS.map((s) => (
                      <tr key={s.name}><td>{s.name}</td><td>{s.role}</td><td>{s.where}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>Some of these providers are outside Morocco. Data sent abroad is protected by contract and encrypted in transit. We do not sell personal data and do not use advertising or tracking services.</p>
            </>
          ),
        },
        {
          title: "How long we keep it",
          body: [
            "Guest forms: deleted automatically one year after the guest's departure date.",
            "Staff accounts: until the account is deleted. Deleting a business account deletes its properties, guest forms, staff accounts and logs at once.",
            "Email codes: unusable after 10 minutes and erased within 2 days. A record that an email was sent (without its content) is kept for 90 days.",
            "Messages to us: up to 2 years after we answer them.",
          ],
        },
        {
          title: "Security",
          body: "All connections use HTTPS. Passwords are hashed, sign-in sessions are short and can be revoked, and too many wrong tries are blocked. Every business's data is separated in the database by row-level security.",
        },
        {
          title: "Cookies",
          body: (
            <p>RiadPass uses only the cookies it needs to work, such as keeping staff signed in. There are no advertising or tracking cookies. Read more in the <Link href="/cookies">cookie policy</Link>.</p>
          ),
        },
        {
          title: "Emails",
          body: "We only send emails that you ask for, such as a code to confirm your email or reset your password. We send no newsletters or advertising, so there is nothing to unsubscribe from. If you still get emails you didn't ask for, tell us and we will stop them.",
        },
        {
          id: "rights",
          title: "Your rights",
          body: (
            <>
              <p>You can ask to see a copy of your data, correct it, delete it, or object to its use. You can also complain to the CNDP (Commission nationale de contrôle de la protection des données à caractère personnel, cndp.ma), or, in the European Union, to your data protection authority.</p>
              <ul className="list-disc ps-5">
                <li>Guests: ask the reception of the property you stayed at, which is responsible for your form. You can also <Link href="/contact?topic=access">write to us</Link> and we will pass on your request and help the property answer it. Some data must be kept for the legal period even if you ask for deletion.</li>
                <li>Managers: you can correct your details and delete your whole business account yourself on the <b>Account</b> page in RiadPass.</li>
                <li>Receptionists: ask your manager, who can change or remove your account, or <Link href="/contact?topic=deletion">write to us</Link>.</li>
              </ul>
              <p>We answer requests free of charge, usually within a few working days.</p>
            </>
          ),
        },
        {
          title: "Changes",
          body: "If we change this policy, we will update the date at the top. If the change affects how your data is used, we will tell managers when they next sign in.",
        },
      ]}
    />
  );
}
