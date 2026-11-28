import { config } from "dotenv";
import bcrypt from "bcryptjs";
import postgres from "postgres";

config({ path: [".env.local", ".env"], quiet: true });

const SIGNATURE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

function isoOffset(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error("MIGRATION_DATABASE_URL is not set");
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  const password = process.env.SEED_PASSWORD ?? "riadpass-demo";
  const hash = await bcrypt.hash(password, 10);

  await sql.begin(async (tx) => {
    await tx`delete from properties where slug in ('dar-zitoun', 'dar-lalla-fes')`;

    const [zitoun] = await tx<{ id: string }[]>`
      insert into properties (name, slug, address, city, phone, stdn_number, cover_image)
      values ('Riad Dar Zitoun', 'dar-zitoun', 'Derb Zitoun, Medina', 'Marrakech', '+212 5 24 00 00 00', 'MK-04-01872', '/photos/courtyard-pool.jpg')
      returning id`;
    const [fes] = await tx<{ id: string }[]>`
      insert into properties (name, slug, address, city, stdn_number, cover_image)
      values ('Dar Lalla Fès', 'dar-lalla-fes', 'Talaa Kebira', 'Fès', 'FE-02-00451', '/photos/zellige-pool.jpg')
      returning id`;

    const [salma] = await tx<{ id: string }[]>`
      insert into users (property_id, name, email, password_hash, role)
      values (${zitoun.id}, 'Salma Idrissi', 'salma@dar-zitoun.test', ${hash}, 'receptionist') returning id`;
    await tx`insert into users (property_id, name, email, password_hash, role)
             values (${zitoun.id}, 'Karim Benali', 'karim@dar-zitoun.test', ${hash}, 'manager')`;
    await tx`insert into users (property_id, name, email, password_hash, role)
             values (${fes.id}, 'Nadia Tazi', 'nadia@dar-lalla-fes.test', ${hash}, 'manager')`;

    const [qr] = await tx<{ id: string }[]>`
      insert into checkin_links (property_id, token, type, created_by)
      values (${zitoun.id}, 'demo-reception-qr-zitoun', 'public_qr', ${salma.id}) returning id`;
    await tx`insert into checkin_links (property_id, token, type, label, expires_at, created_by)
             values (${zitoun.id}, 'demo-personal-link-emma', 'personal', 'Emma Walsh', now() + interval '14 days', ${salma.id})`;
    await tx`insert into checkin_links (property_id, token, type, label, expires_at, created_by)
             values (${zitoun.id}, 'demo-expired-link-88213', 'personal', 'Booking 88213', now() - interval '2 days', ${salma.id})`;
    await tx`insert into checkin_links (property_id, token, type, created_by)
             values (${fes.id}, 'demo-reception-qr-fes', 'public_qr', null)`;

    const guests = [
      { ref: "DZ-4827", last: "DUBOIS", first: "Claire Marie", sex: "F", dob: "1988-03-14", pob: "Lyon, France", nat: "FRA", res: "FRA", addr: "12 rue des Tanneurs", city: "Lyon", doc: "passport", num: "21AB34567", arr: 7, dep: 10, status: "to_review", children: 1, source: "link" },
      { ref: "DZ-5110", last: "EL AMRANI", first: "Youssef", sex: "M", dob: "1991-06-02", pob: "Casablanca, Maroc", nat: "MAR", res: "MAR", addr: "45 boulevard Zerktouni", city: "Casablanca", doc: "cnie", num: "BE782341", arr: 0, dep: 2, status: "to_review", children: 0, source: "qr" },
      { ref: "DZ-6602", last: "BECKER", first: "Hannah", sex: "F", dob: "1979-11-23", pob: "Hamburg, Deutschland", nat: "DEU", res: "DEU", addr: "Lindenstraße 8", city: "Hamburg", doc: "passport", num: "C4F7K9L21", arr: 0, dep: 4, status: "to_review", children: 0, source: "link" },
      { ref: "DZ-7344", last: "TANAKA", first: "Yuki", sex: "F", dob: "1985-02-09", pob: "Osaka, Japan", nat: "JPN", res: "JPN", addr: "3-4-1 Umeda", city: "Osaka", doc: "passport", num: "TR4419873", arr: 0, dep: 3, status: "confirmed", children: 2, source: "link" },
      { ref: "DZ-2209", last: "ROSSI", first: "Marco", sex: "M", dob: "1983-07-30", pob: "Torino, Italia", nat: "ITA", res: "ITA", addr: "Via Roma 21", city: "Torino", doc: "passport", num: "YB2290415", arr: -3, dep: 0, status: "declared", children: 0, source: "link" },
    ];

    for (const g of guests) {
      const [s] = await tx<{ id: string }[]>`
        insert into checkin_sessions (property_id, link_id, reference_code, language, adults, children_under_18, arrival_date, departure_date)
        values (${zitoun.id}, ${qr.id}, ${g.ref}, 'en', 1, ${g.children}, ${isoOffset(g.arr)}, ${isoOffset(g.dep)}) returning id`;
      await tx`
        insert into guests (property_id, session_id, status, room, last_name, first_names, sex, date_of_birth, place_of_birth,
          nationality, country_of_residence, address, city, document_type, document_number, arrival_date, departure_date,
          occupation, purpose, organisation, scanned_fields, signature_png, source, confirmed_by, confirmed_at, declared_at)
        values (${zitoun.id}, ${s.id}, ${g.status}, ${g.status === "to_review" ? "" : "7"}, ${g.last}, ${g.first}, ${g.sex}, ${g.dob}, ${g.pob},
          ${g.nat}, ${g.res}, ${g.addr}, ${g.city}, ${g.doc}, ${g.num}, ${isoOffset(g.arr)}, ${isoOffset(g.dep)},
          'employee', 'holiday', 'direct', ${["lastName", "firstNames", "dateOfBirth", "documentNumber"]}, ${SIGNATURE}, ${g.source},
          ${g.status === "to_review" ? null : salma.id}, ${g.status === "to_review" ? null : new Date()}, ${g.status === "declared" ? new Date() : null})`;
    }

    await tx`
      insert into guests (property_id, status, last_name, first_names, sex, date_of_birth, place_of_birth, nationality, country_of_residence,
        address, city, document_type, document_number, arrival_date, departure_date, occupation, purpose, organisation, signature_png, source)
      values (${fes.id}, 'to_review', 'MARTIN', 'Paul', 'M', '1970-01-01', 'Paris', 'FRA', 'FRA', '1 rue de Rivoli', 'Paris',
        'passport', '99XX00000', ${isoOffset(0)}, ${isoOffset(1)}, 'retired', 'holiday', 'direct', ${SIGNATURE}, 'qr')`;
  });

  console.log("Seeded demo data.");
  console.log(`Staff logins (password: ${password}): salma@dar-zitoun.test (receptionist), karim@dar-zitoun.test (manager)`);
  console.log("Guest links: /c/demo-reception-qr-zitoun  /c/demo-personal-link-emma  /c/demo-expired-link-88213");
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
