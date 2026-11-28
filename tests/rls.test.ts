import { config } from "dotenv";
import { describe, expect, it } from "vitest";
import { type Query, runTransaction } from "../scripts/db-client";

config({ path: [".env.local", ".env"], quiet: true });

const url = process.env.APP_DATABASE_URL_UNPOOLED ?? process.env.APP_DATABASE_URL ?? "";

async function asProperty<T>(propertyId: string | null, query: Query): Promise<T[]> {
  const queries: Query[] = propertyId ? [{ text: "select set_config('app.property_id', $1, true)", params: [propertyId] }, query] : [query];
  const results = await runTransaction<T>(url, queries);
  return results[results.length - 1];
}

async function propertyIdForToken(token: string): Promise<string> {
  const [rows] = await runTransaction<{ property_id: string }>(url, [{ text: "select property_id from resolve_checkin_token($1)", params: [token] }]);
  return rows[0].property_id;
}

describe("row-level security", () => {
  it("connects as the restricted app role", async () => {
    const [rows] = await runTransaction<{ who: string; bypass: boolean }>(url, [
      { text: "select current_user as who, (select rolbypassrls from pg_roles where rolname = current_user) as bypass" },
    ]);
    expect(rows[0]).toEqual({ who: "riadpass_app", bypass: false });
  });

  it("shows nothing when no property is set", async () => {
    const rows = await asProperty(null, { text: "select id from guests" });
    expect(rows).toHaveLength(0);
  });

  it("only shows a property its own guests", async () => {
    const zitoun = await propertyIdForToken("demo-reception-qr-zitoun");
    const fes = await propertyIdForToken("demo-reception-qr-fes");
    const zitounGuests = await asProperty<{ property_id: string }>(zitoun, { text: "select property_id from guests" });
    const fesGuests = await asProperty<{ property_id: string }>(fes, { text: "select property_id from guests" });
    expect(zitounGuests.length).toBeGreaterThan(0);
    expect(fesGuests.length).toBeGreaterThan(0);
    expect(zitounGuests.every((g) => g.property_id === zitoun)).toBe(true);
    expect(fesGuests.every((g) => g.property_id === fes)).toBe(true);
  });

  it("blocks writing a guest into another property", async () => {
    const zitoun = await propertyIdForToken("demo-reception-qr-zitoun");
    const fes = await propertyIdForToken("demo-reception-qr-fes");
    await expect(
      asProperty(zitoun, {
        text: `insert into guests (property_id, last_name, first_names, sex, date_of_birth, place_of_birth, nationality, country_of_residence,
                 address, city, document_type, document_number, arrival_date, departure_date, occupation, purpose, organisation, signature_png)
               values ($1, 'X', 'Y', 'M', '1990-01-01', 'Z', 'FRA', 'FRA', 'A', 'B', 'passport', 'AB1234', '2026-01-01', '2026-01-02',
                 'other', 'other', 'other', 'data:image/png;base64,AA==')`,
        params: [fes],
      }),
    ).rejects.toThrow(/row-level security/);
  });

  it("cannot update another property's guests", async () => {
    const zitoun = await propertyIdForToken("demo-reception-qr-zitoun");
    const updated = await asProperty(zitoun, { text: "update guests set room = 'hacked' where last_name = 'MARTIN' returning id" });
    expect(updated).toHaveLength(0);
  });
});
