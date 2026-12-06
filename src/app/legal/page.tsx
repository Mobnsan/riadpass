import Link from "next/link";
import { LegalPage } from "@/components/legal";
import { BUSINESS } from "@/lib/business";

export const metadata = { title: "Legal notice" };

export default function LegalNoticePage() {
  const owner = [
    ["Service", BUSINESS.brand],
    ["Publisher", BUSINESS.legalName],
    ["Registered address", BUSINESS.address],
    ["Registration (RC / ICE)", BUSINESS.registration],
    ["CNDP declaration", BUSINESS.cndp],
    ["Based in", `${BUSINESS.city}, ${BUSINESS.country}`],
    ["Email", BUSINESS.email],
    ["Phone", BUSINESS.phone],
  ].filter(([, v]) => v);
  return (
    <LegalPage
      title="Legal notice"
      intro="Who runs RiadPass, who hosts it, and how to reach us."
      updated="6 December 2026"
      sections={[
        {
          title: "Who runs RiadPass",
          body: (
            <>
              <p>RiadPass is an independent project built by a small team of friends based in {BUSINESS.city}, {BUSINESS.country}. It is not a registered company yet. If it becomes one, its legal name, address and registration numbers will be published here.</p>
              {owner.length > 2 && (
                <dl className="mt-3 grid grid-cols-[minmax(0,auto)_1fr] gap-x-6 gap-y-1.5">
                  {owner.map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="font-medium text-[var(--ink)]">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          ),
        },
        { title: "Contact", body: <p>Write to us with the <Link href="/contact">contact form</Link>. It reaches the RiadPass team directly, and we answer by email.</p> },
        {
          title: "Hosting",
          body: [
            "Application: Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, United States.",
            "Database and photo storage: Neon, a Databricks company, servers in Frankfurt, Germany.",
          ],
        },
        {
          title: "Photos and fonts",
          body: (
            <>
              <p>The demonstration photos come from Wikimedia Commons and are used under their Creative Commons licences:</p>
              <ul className="list-disc ps-5">
                <li>Courtyard pool and zellige pool: “Riad Maroc 033” and “Riad Maroc 034” by Arnaud 25, CC BY-SA 3.0.</li>
                <li>Roof terrace at night and terrace lounge: “Riad Cinnamon roof terrace at night” and “Magical Dar Habiba Marrakech” by Marrakechriads, CC BY-SA 3.0.</li>
                <li>Lanterns: “Oriental hanging lanterns, Souk Haddadine” by Petar Milošević, CC BY-SA 4.0.</li>
              </ul>
              <p>Licences: <a href="https://creativecommons.org/licenses/by-sa/3.0/" rel="noopener noreferrer">CC BY-SA 3.0</a> and <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener noreferrer">CC BY-SA 4.0</a>. Photos that properties upload belong to them.</p>
              <p>Fonts: Poppins, Jost, Cormorant Garamond, IBM Plex Mono and IBM Plex Sans Arabic, all under the SIL Open Font License 1.1, served from our own servers.</p>
            </>
          ),
        },
      ]}
    />
  );
}
