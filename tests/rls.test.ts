import { config } from "dotenv";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

config({ path: [".env.local", ".env"], quiet: true });

const app = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });

afterAll(async () => {
  await app.end();
});

async function asProperty<T>(propertyId: string | null, fn: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return (await app.begin(async (tx) => {
    if (propertyId) await tx`select set_config('app.property_id', ${propertyId}, true)`;
    return fn(tx);
  })) as T;
}

async function propertyIdForToken(token: string): Promise<string> {
  const [row] = await app<{ property_id: string }[]>`select property_id from resolve_checkin_token(${token})`;
  return row.property_id;
}

describe("row-level security", () => {
  it("shows nothing when no property is set", async () => {
    const rows = await asProperty(null, (tx) => tx`select id from guests`);
    expect(rows).toHaveLength(0);
  });

  it("only shows a property its own guests", async () => {
    const zitoun = await propertyIdForToken("demo-reception-qr-zitoun");
    const fes = await propertyIdForToken("demo-reception-qr-fes");
    const zitounGuests = await asProperty(zitoun, (tx) => tx<{ property_id: string }[]>`select property_id from guests`);
    const fesGuests = await asProperty(fes, (tx) => tx<{ property_id: string }[]>`select property_id from guests`);
    expect(zitounGuests.length).toBeGreaterThan(0);
    expect(fesGuests.length).toBeGreaterThan(0);
    expect(zitounGuests.every((g) => g.property_id === zitoun)).toBe(true);
    expect(fesGuests.every((g) => g.property_id === fes)).toBe(true);
  });

  it("blocks writing a guest into another property", async () => {
    const zitoun = await propertyIdForToken("demo-reception-qr-zitoun");
    const fes = await propertyIdForToken("demo-reception-qr-fes");
    await expect(
      asProperty(zitoun, (tx) => tx`
        insert into guests (property_id, last_name, first_names, sex, date_of_birth, place_of_birth, nationality, country_of_residence,
          address, city, document_type, document_number, arrival_date, departure_date, occupation, purpose, organisation, signature_png)
        values (${fes}, 'X', 'Y', 'M', '1990-01-01', 'Z', 'FRA', 'FRA', 'A', 'B', 'passport', 'AB1234', '2026-01-01', '2026-01-02',
          'other', 'other', 'other', 'data:image/png;base64,AA==')`),
    ).rejects.toThrow(/row-level security/);
  });

  it("cannot update another property's guests", async () => {
    const zitoun = await propertyIdForToken("demo-reception-qr-zitoun");
    const updated = await asProperty(zitoun, (tx) => tx`update guests set room = 'hacked' where last_name = 'MARTIN' returning id`);
    expect(updated).toHaveLength(0);
  });
});
