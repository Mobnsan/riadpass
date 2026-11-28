import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { type Query, runTransaction } from "./db-client";

config({ path: [".env.local", ".env"], quiet: true });

const SIGNATURE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

function isoOffset(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const GUESTS = [
  { ref: "DZ-4827", last: "DUBOIS", first: "Claire Marie", sex: "F", dob: "1988-03-14", pob: "Lyon, France", nat: "FRA", addr: "12 rue des Tanneurs", city: "Lyon", doc: "passport", num: "21AB34567", arr: 7, dep: 10, status: "to_review", children: 1 },
  { ref: "DZ-5110", last: "EL AMRANI", first: "Youssef", sex: "M", dob: "1991-06-02", pob: "Casablanca, Maroc", nat: "MAR", addr: "45 boulevard Zerktouni", city: "Casablanca", doc: "cnie", num: "BE782341", arr: 0, dep: 2, status: "to_review", children: 0 },
  { ref: "DZ-6602", last: "BECKER", first: "Hannah", sex: "F", dob: "1979-11-23", pob: "Hamburg, Deutschland", nat: "DEU", addr: "Lindenstraße 8", city: "Hamburg", doc: "passport", num: "C4F7K9L21", arr: 0, dep: 4, status: "to_review", children: 0 },
  { ref: "DZ-7344", last: "TANAKA", first: "Yuki", sex: "F", dob: "1985-02-09", pob: "Osaka, Japan", nat: "JPN", addr: "3-4-1 Umeda", city: "Osaka", doc: "passport", num: "TR4419873", arr: 0, dep: 3, status: "confirmed", children: 2 },
  { ref: "DZ-2209", last: "ROSSI", first: "Marco", sex: "M", dob: "1983-07-30", pob: "Torino, Italia", nat: "ITA", addr: "Via Roma 21", city: "Torino", doc: "passport", num: "YB2290415", arr: -3, dep: 0, status: "declared", children: 0 },
];

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error("MIGRATION_DATABASE_URL is not set");
  const password = process.env.SEED_PASSWORD ?? "riadpass-demo";
  const hash = await bcrypt.hash(password, 10);
  const zitoun = randomUUID();
  const fes = randomUUID();
  const salma = randomUUID();
  const qr = randomUUID();

  const q: Query[] = [
    { text: "delete from properties where slug in ('dar-zitoun', 'dar-lalla-fes')" },
    {
      text: `insert into properties (id, name, slug, address, city, phone, stdn_number, cover_image) values
             ($1, 'Riad Dar Zitoun', 'dar-zitoun', 'Derb Zitoun, Medina', 'Marrakech', '+212 5 24 00 00 00', 'MK-04-01872', '/photos/courtyard-pool.jpg'),
             ($2, 'Dar Lalla Fès', 'dar-lalla-fes', 'Talaa Kebira', 'Fès', '', 'FE-02-00451', '/photos/zellige-pool.jpg')`,
      params: [zitoun, fes],
    },
    {
      text: `insert into users (id, property_id, name, email, password_hash, role) values
             ($1, $2, 'Salma Idrissi', 'salma@dar-zitoun.test', $4, 'receptionist'),
             (gen_random_uuid(), $2, 'Karim Benali', 'karim@dar-zitoun.test', $4, 'manager'),
             (gen_random_uuid(), $3, 'Nadia Tazi', 'nadia@dar-lalla-fes.test', $4, 'manager')`,
      params: [salma, zitoun, fes, hash],
    },
    {
      text: `insert into checkin_links (id, property_id, token, type, label, expires_at, created_by) values
             ($1, $2, 'demo-reception-qr-zitoun', 'public_qr', '', null, $3),
             (gen_random_uuid(), $2, 'demo-personal-link-emma', 'personal', 'Emma Walsh', now() + interval '14 days', $3),
             (gen_random_uuid(), $2, 'demo-expired-link-88213', 'personal', 'Booking 88213', now() - interval '2 days', $3),
             (gen_random_uuid(), $4, 'demo-reception-qr-fes', 'public_qr', '', null, null)`,
      params: [qr, zitoun, salma, fes],
    },
  ];

  for (const g of GUESTS) {
    const session = randomUUID();
    const reviewed = g.status !== "to_review";
    q.push({
      text: `insert into checkin_sessions (id, property_id, link_id, reference_code, language, adults, children_under_18, arrival_date, departure_date)
             values ($1, $2, $3, $4, 'en', 1, $5, $6, $7)`,
      params: [session, zitoun, qr, g.ref, g.children, isoOffset(g.arr), isoOffset(g.dep)],
    });
    q.push({
      text: `insert into guests (property_id, session_id, status, room, last_name, first_names, sex, date_of_birth, place_of_birth,
               nationality, country_of_residence, address, city, document_type, document_number, arrival_date, departure_date,
               occupation, purpose, organisation, scanned_fields, signature_png, source, confirmed_by, confirmed_at, declared_at)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10, $11, $12, $13, $14, $15, $16,
               'employee', 'holiday', 'direct', $17, $18, 'link', $19,
               case when $20::boolean then now() else null end, case when $21::boolean then now() else null end)`,
      params: [
        zitoun, session, g.status, reviewed ? "7" : "", g.last, g.first, g.sex, g.dob, g.pob, g.nat, g.addr, g.city, g.doc, g.num,
        isoOffset(g.arr), isoOffset(g.dep), ["lastName", "firstNames", "dateOfBirth", "documentNumber"], SIGNATURE,
        reviewed ? salma : null, reviewed, g.status === "declared",
      ],
    });
  }

  q.push({
    text: `insert into guests (property_id, status, last_name, first_names, sex, date_of_birth, place_of_birth, nationality, country_of_residence,
             address, city, document_type, document_number, arrival_date, departure_date, occupation, purpose, organisation, signature_png, source)
           values ($1, 'to_review', 'MARTIN', 'Paul', 'M', '1970-01-01', 'Paris', 'FRA', 'FRA', '1 rue de Rivoli', 'Paris',
             'passport', '99XX00000', $2, $3, 'retired', 'holiday', 'direct', $4, 'qr')`,
    params: [fes, isoOffset(0), isoOffset(1), SIGNATURE],
  });

  await runTransaction(url, q);
  console.log("Seeded demo data.");
  console.log(`Staff logins (password: ${password}): salma@dar-zitoun.test (receptionist), karim@dar-zitoun.test (manager)`);
  console.log("Guest links: /c/demo-reception-qr-zitoun  /c/demo-personal-link-emma  /c/demo-expired-link-88213");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
