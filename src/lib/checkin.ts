import "server-only";
import { query, withProperty } from "./db";
import type { Language, SubmissionInput } from "./domain";
import { hashIp, newReferenceCode } from "./tokens";

export type PublicProperty = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  coverImage: string;
  photos: string[];
  languages: Language[];
  info: GuestInfo;
};

export type GuestInfo = {
  kind: string;
  description: string;
  rooms: number | null;
  checkInFrom: string;
  checkOutUntil: string;
  email: string;
  website: string;
  whatsapp: string;
  wifiName: string;
  wifiPassword: string;
  houseRules: string;
  amenities: string[];
};

export type LinkState =
  | { kind: "ok"; linkId: string; linkType: "personal" | "public_qr"; property: PublicProperty }
  | { kind: "expired"; property: PublicProperty; expiredAt: string }
  | { kind: "used"; property: PublicProperty; usedAt: string; reference: string | null }
  | { kind: "revoked"; property: PublicProperty }
  | { kind: "paused"; property: PublicProperty }
  | { kind: "not_found" };

type TokenRow = { link_id: string; property_id: string; link_type: "personal" | "public_qr"; link_status: string; expires_at: Date | null };

async function loadProperty(propertyId: string): Promise<PublicProperty> {
  return withProperty(propertyId, async (tx) => {
    const [p] = await tx<
      {
        id: string;
        name: string;
        address: string;
        city: string;
        phone: string;
        cover_image: string;
        languages: Language[];
        kind: string;
        description: string;
        rooms: number | null;
        check_in_from: string;
        check_out_until: string;
        email: string;
        website: string;
        whatsapp: string;
        wifi_name: string;
        wifi_password: string;
        house_rules: string;
        amenities: string[];
      }[]
    >`select id, name, address, city, phone, cover_image, languages, kind, description, rooms, check_in_from, check_out_until,
        email, website, whatsapp, wifi_name, wifi_password, house_rules, amenities
      from properties where id = ${propertyId}`;
    const photos = await tx<{ storage_key: string }[]>`
      select storage_key from property_photos where property_id = ${propertyId} order by position, created_at limit 12`;
    const urls = photos.map((ph) => `/media/${ph.storage_key}`);
    const ordered = p.cover_image && urls.includes(p.cover_image) ? [p.cover_image, ...urls.filter((u) => u !== p.cover_image)] : urls;
    return {
      id: p.id,
      name: p.name,
      address: p.address,
      city: p.city,
      phone: p.phone,
      coverImage: p.cover_image,
      photos: ordered,
      languages: p.languages,
      info: {
        kind: p.kind,
        description: p.description,
        rooms: p.rooms,
        checkInFrom: p.check_in_from,
        checkOutUntil: p.check_out_until,
        email: p.email,
        website: p.website,
        whatsapp: p.whatsapp,
        wifiName: p.wifi_name,
        wifiPassword: p.wifi_password,
        houseRules: p.house_rules,
        amenities: p.amenities,
      },
    };
  });
}

export async function resolveLink(token: string, options: { markOpened?: boolean } = {}): Promise<LinkState> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return { kind: "not_found" };
  const [row] = await query((sql) => sql<TokenRow[]>`select * from resolve_checkin_token(${token})`);
  if (!row) return { kind: "not_found" };
  const [property, state] = await Promise.all([
    loadProperty(row.property_id),
    query((sql) => sql<{ s: string }[]>`select property_state(${row.property_id}) as s`).then((r) => r[0].s),
  ]);

  if (row.link_status === "revoked") return { kind: "revoked", property };
  if (state !== "active") return { kind: "paused", property };

  if (row.link_status === "used") {
    const [info] = await withProperty(row.property_id, (tx) =>
      tx<{ used_at: Date; reference_code: string | null }[]>`
        select l.used_at, s.reference_code
        from checkin_links l left join checkin_sessions s on s.link_id = l.id
        where l.id = ${row.link_id}
        order by s.submitted_at desc limit 1`,
    );
    return { kind: "used", property, usedAt: info.used_at.toISOString(), reference: info.reference_code };
  }

  if (row.expires_at && row.expires_at.getTime() < Date.now()) {
    return { kind: "expired", property, expiredAt: row.expires_at.toISOString() };
  }

  if (options.markOpened && row.link_type === "personal") {
    await withProperty(row.property_id, (tx) => tx`update checkin_links set opened_at = now() where id = ${row.link_id} and opened_at is null`);
  }

  return { kind: "ok", linkId: row.link_id, linkType: row.link_type, property };
}

export type SubmitResult =
  | { ok: true; reference: string }
  | { ok: false; error: "not_found" | "expired" | "used" | "revoked" | "paused" | "rate_limited" };

export async function submitCheckin(token: string, input: SubmissionInput, meta: { ip: string; viaReception: boolean }): Promise<SubmitResult> {
  const state = await resolveLink(token);
  if (state.kind !== "ok") return { ok: false, error: state.kind };
  const { property, linkId, linkType } = state;

  return withProperty(property.id, async (tx) => {
    if (linkType === "public_qr" && !meta.viaReception) {
      const [{ count, limit }] = await tx<{ count: number; limit: number }[]>`
        select
          (select count(*)::int from checkin_sessions where link_id = ${linkId} and submitted_at > now() - interval '1 hour') as count,
          (select qr_hourly_limit from properties where id = ${property.id}) as limit`;
      if (count >= limit) return { ok: false, error: "rate_limited" } as const;
    }

    if (linkType === "personal") {
      const claimed = await tx`update checkin_links set status = 'used', used_at = now() where id = ${linkId} and status = 'active' returning id`;
      if (claimed.length === 0) return { ok: false, error: "used" } as const;
    }

    let reference = "";
    let sessionId = "";
    for (let attempt = 0; attempt < 5 && !sessionId; attempt++) {
      reference = newReferenceCode(property.name);
      const rows = await tx<{ id: string }[]>`
        insert into checkin_sessions (property_id, link_id, reference_code, language, adults, children_under_18, arrival_date, departure_date, ip_hash)
        values (${property.id}, ${linkId}, ${reference}, ${input.language}, ${input.adults.length}, ${input.childrenUnder18},
                ${input.arrivalDate}, ${input.departureDate}, ${hashIp(meta.ip, property.id)})
        on conflict (property_id, reference_code) do nothing
        returning id`;
      sessionId = rows[0]?.id ?? "";
    }
    if (!sessionId) throw new Error("Could not allocate a reference code");

    const source = meta.viaReception ? "reception" : linkType === "public_qr" ? "qr" : "link";
    for (const [index, adult] of input.adults.entries()) {
      await tx`
        insert into guests (
          property_id, session_id, is_primary, last_name, first_names, sex, date_of_birth, place_of_birth,
          nationality, country_of_residence, address, city, document_type, document_number,
          arrival_date, departure_date, occupation, purpose, organisation, scanned_fields, signature_png, source
        ) values (
          ${property.id}, ${sessionId}, ${index === 0}, ${adult.lastName.toUpperCase()}, ${adult.firstNames}, ${adult.sex},
          ${adult.dateOfBirth}, ${adult.placeOfBirth}, ${adult.nationality}, ${adult.countryOfResidence}, ${adult.address},
          ${adult.city}, ${adult.documentType}, ${adult.documentNumber}, ${input.arrivalDate}, ${input.departureDate},
          ${adult.occupation}, ${input.purpose}, ${input.organisation}, ${adult.scannedFields}, ${adult.signaturePng}, ${source}
        )`;
    }

    const primary = input.adults[0];
    await tx`
      insert into audit_log (property_id, action, target_type, target_id, detail)
      values (${property.id}, 'form_submitted', 'session', ${sessionId},
              ${tx.json({ reference, adults: input.adults.length, source, name: `${primary.firstNames} ${primary.lastName}` })})`;

    return { ok: true, reference } as const;
  });
}
