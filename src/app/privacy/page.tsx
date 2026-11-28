import Link from "next/link";
import { Logo } from "@/components/icons";

export const metadata = { title: "Privacy" };

const SECTIONS = [
  {
    title: "What we store",
    body: "Only the fields of the official individual guest form: name, sex, date and place of birth, nationality, residence, document type and number, dates of stay, number of children, occupation, purpose of stay, how the stay was booked, and the signature. We never store a photo of an ID card or passport: it is read on the guest's phone and discarded.",
  },
  { title: "Why", body: "Moroccan law requires accommodation providers to record every guest and to declare stays to the authorities (STDN). That is the only use of this data." },
  { title: "How long", body: "Guest forms are kept for one year after departure, then deleted." },
  { title: "Who is responsible", body: "The riad or guest house is the data controller. RiadPass processes the data on its behalf and only on its instructions." },
  { title: "Your rights", body: "Under Law 09-08 you can ask to see, correct or object to the use of your data, at the riad's reception." },
];

export default function PrivacyPage() {
  return (
    <div className="site">
      <nav className="mx-auto flex max-w-[1160px] items-center gap-3 px-4 py-5 sm:px-6">
        <Link href="/" className="no-underline" style={{ color: "var(--ink)" }}><Logo /></Link>
      </nav>
      <main className="mx-auto max-w-[1160px] px-4 pb-16 sm:px-6">
        <div className="mb-9 rounded-[32px] bg-[var(--green)] px-7 py-10 text-white sm:px-12">
          <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em] sm:text-[42px]">Privacy and data protection</h1>
          <p className="mt-2 max-w-[560px] opacity-80">What we store, why, for how long, and your rights under Law 09-08.</p>
        </div>
        <article className="flex max-w-[680px] flex-col gap-3.5 text-[15px] leading-[1.75] text-[#3A3C35]">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h2 className="mt-3 text-[20px] font-semibold tracking-[-0.015em] text-[var(--ink)]">{s.title}</h2>
              <p>{s.body}</p>
            </section>
          ))}
        </article>
      </main>
    </div>
  );
}
