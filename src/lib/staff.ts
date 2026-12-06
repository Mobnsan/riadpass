import "server-only";
import type { StaffSession } from "./auth";
import { query, type Tx, withOrg, withProperty } from "./db";
import { addDays, todayIso, toIsoDate } from "./dates";
import type { GuestStatus } from "./domain";
import { newLinkToken } from "./tokens";

export type GuestRow = {
  id: string;
  sessionId: string | null;
  isPrimary: boolean;
  status: GuestStatus;
  room: string;
  lastName: string;
  firstNames: string;
  nationality: string;
  documentType: string;
  documentNumber: string;
  arrivalDate: string;
  departureDate: string;
  source: string;
  createdAt: string;
  groupAdults: number;
  groupChildren: number;
  reference: string;
};

type RawGuest = {
  id: string;
  session_id: string | null;
  is_primary: boolean;
  status: GuestStatus;
  room: string;
  last_name: string;
  first_names: string;
  nationality: string;
  document_type: string;
  document_number: string;
  arrival_date: Date;
  departure_date: Date;
  source: string;
  created_at: Date;
  group_adults: number | null;
  group_children: number | null;
  reference_code: string | null;
};

function mapGuest(r: RawGuest): GuestRow {
  return {
    id: r.id,
    sessionId: r.session_id,
    isPrimary: r.is_primary,
    status: r.status,
    room: r.room,
    lastName: r.last_name,
    firstNames: r.first_names,
    nationality: r.nationality,
    documentType: r.document_type,
    documentNumber: r.document_number,
    arrivalDate: toIsoDate(r.arrival_date),
    departureDate: toIsoDate(r.departure_date),
    source: r.source,
    createdAt: r.created_at.toISOString(),
    groupAdults: r.group_adults ?? 1,
    groupChildren: r.group_children ?? 0,
    reference: r.reference_code ?? "",
  };
}

const GUEST_SELECT = (tx: Tx) => tx`
  select g.id, g.session_id, g.is_primary, g.status, g.room, g.last_name, g.first_names, g.nationality,
         g.document_type, g.document_number, g.arrival_date, g.departure_date, g.source, g.created_at,
         s.adults as group_adults, s.children_under_18 as group_children, s.reference_code
  from guests g left join checkin_sessions s on s.id = g.session_id`;

function withStaffNames<T>(session: StaffSession, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withOrg(session.orgId, fn, session.propertyId);
}

export async function audit(tx: Tx, session: StaffSession, action: string, targetType: string, targetId: string, detail: object = {}) {
  await tx`
    insert into audit_log (property_id, user_id, action, target_type, target_id, detail)
    values (${session.propertyId}, ${session.userId}, ${action}, ${targetType}, ${targetId}, ${tx.json(detail as never)})`;
}

export async function getPropertySummary(session: StaffSession) {
  return withProperty(session.propertyId, async (tx) => {
    const [p] = await tx<{ name: string; city: string; cover_image: string; link_expiry_days: number }[]>`
      select name, city, cover_image, link_expiry_days from properties where id = ${session.propertyId}`;
    const [{ to_review }] = await tx<{ to_review: number }[]>`select count(*)::int as to_review from guests where status = 'to_review'`;
    return { name: p.name, city: p.city, coverImage: p.cover_image, linkExpiryDays: p.link_expiry_days, toReview: to_review };
  });
}

export async function getTodayOverview(session: StaffSession) {
  const today = todayIso();
  return withProperty(session.propertyId, async (tx) => {
    const toReview = (await tx<RawGuest[]>`${GUEST_SELECT(tx)} where g.status = 'to_review' order by g.created_at asc limit 50`).map(mapGuest);
    const arriving = (await tx<RawGuest[]>`${GUEST_SELECT(tx)} where g.arrival_date = ${today} and g.status <> 'rejected' order by g.last_name`).map(mapGuest);
    const departing = (await tx<RawGuest[]>`${GUEST_SELECT(tx)} where g.departure_date = ${today} and g.status <> 'rejected' order by g.last_name`).map(mapGuest);
    const [{ in_house }] = await tx<{ in_house: number }[]>`
      select count(*)::int as in_house from guests
      where status in ('confirmed', 'declared') and arrival_date <= ${today} and departure_date > ${today}`;
    const [{ links_open }] = await tx<{ links_open: number }[]>`
      select count(*)::int as links_open from checkin_links
      where type = 'personal' and status = 'active' and (expires_at is null or expires_at > now())`;
    return { today, toReview, arriving, departing, inHouse: in_house, linksOpen: links_open };
  });
}

export type GuestFilters = { status?: GuestStatus | "all"; q?: string; page?: number };
export const PAGE_SIZE = 20;

export async function listGuests(session: StaffSession, filters: GuestFilters) {
  const page = Math.max(1, filters.page ?? 1);
  const status = filters.status && filters.status !== "all" ? filters.status : null;
  const q = filters.q?.trim() ? `%${filters.q.trim().replace(/[%_]/g, "")}%` : null;
  return withProperty(session.propertyId, async (tx) => {
    const where = tx`
      where (${status}::text is null or g.status = ${status})
        and (${q}::text is null or g.last_name ilike ${q} or g.first_names ilike ${q} or g.document_number ilike ${q} or s.reference_code ilike ${q})`;
    const rows = (await tx<RawGuest[]>`
      ${GUEST_SELECT(tx)} ${where}
      order by (g.status = 'to_review') desc, g.arrival_date desc, g.created_at desc
      limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`).map(mapGuest);
    const [{ total }] = await tx<{ total: number }[]>`
      select count(*)::int as total from guests g left join checkin_sessions s on s.id = g.session_id ${where}`;
    const counts = await tx<{ status: GuestStatus; n: number }[]>`select status, count(*)::int as n from guests group by status`;
    const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.n])) as Partial<Record<GuestStatus, number>>;
    return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), byStatus };
  });
}

export type GuestDetail = GuestRow & {
  sex: string;
  dateOfBirth: string;
  placeOfBirth: string;
  countryOfResidence: string;
  address: string;
  city: string;
  occupation: string;
  purpose: string;
  organisation: string;
  scannedFields: string[];
  signaturePng: string;
  swornAt: string;
  rejectReason: string;
  confirmedAt: string | null;
  confirmedBy: string | null;
  group: GuestRow[];
};

export async function getGuest(session: StaffSession, id: string): Promise<GuestDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return withStaffNames(session, async (tx) => {
    const [base] = await tx<RawGuest[]>`${GUEST_SELECT(tx)} where g.id = ${id}`;
    if (!base) return null;
    const [extra] = await tx<
      {
        sex: string;
        date_of_birth: Date;
        place_of_birth: string;
        country_of_residence: string;
        address: string;
        city: string;
        occupation: string;
        purpose: string;
        organisation: string;
        scanned_fields: string[];
        signature_png: string;
        sworn_at: Date;
        reject_reason: string;
        confirmed_at: Date | null;
        confirmed_by_name: string | null;
      }[]
    >`
      select g.sex, g.date_of_birth, g.place_of_birth, g.country_of_residence, g.address, g.city, g.occupation, g.purpose,
             g.organisation, g.scanned_fields, g.signature_png, g.sworn_at, g.reject_reason, g.confirmed_at, u.name as confirmed_by_name
      from guests g left join users u on u.id = g.confirmed_by where g.id = ${id}`;
    const group = base.session_id
      ? (await tx<RawGuest[]>`${GUEST_SELECT(tx)} where g.session_id = ${base.session_id} and g.id <> ${id} order by g.is_primary desc, g.created_at`).map(mapGuest)
      : [];
    await audit(tx, session, "form_viewed", "guest", id);
    return {
      ...mapGuest(base),
      sex: extra.sex,
      dateOfBirth: toIsoDate(extra.date_of_birth),
      placeOfBirth: extra.place_of_birth,
      countryOfResidence: extra.country_of_residence,
      address: extra.address,
      city: extra.city,
      occupation: extra.occupation,
      purpose: extra.purpose,
      organisation: extra.organisation,
      scannedFields: extra.scanned_fields,
      signaturePng: extra.signature_png,
      swornAt: extra.sworn_at.toISOString(),
      rejectReason: extra.reject_reason,
      confirmedAt: extra.confirmed_at?.toISOString() ?? null,
      confirmedBy: extra.confirmed_by_name,
      group,
    };
  });
}

export async function confirmGuest(session: StaffSession, id: string, room: string) {
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx`
      update guests set status = 'confirmed', room = ${room.trim()}, reject_reason = '', confirmed_by = ${session.userId},
                        confirmed_at = now(), updated_at = now()
      where id = ${id} and status in ('to_review', 'rejected') returning id`;
    if (rows.length) await audit(tx, session, "form_confirmed", "guest", id, { room: room.trim() });
    return rows.length > 0;
  });
}

export async function rejectGuest(session: StaffSession, id: string, reason: string) {
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx`
      update guests set status = 'rejected', reject_reason = ${reason.trim()}, confirmed_by = null, confirmed_at = null, updated_at = now()
      where id = ${id} and status in ('to_review', 'confirmed') returning id`;
    if (rows.length) await audit(tx, session, "form_rejected", "guest", id, { reason: reason.trim() });
    return rows.length > 0;
  });
}

export async function reopenGuest(session: StaffSession, id: string) {
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx`
      update guests set status = 'to_review', confirmed_by = null, confirmed_at = null, updated_at = now()
      where id = ${id} and status in ('confirmed', 'rejected') returning id`;
    if (rows.length) await audit(tx, session, "form_reopened", "guest", id);
    return rows.length > 0;
  });
}

export type GuestEdit = {
  lastName: string;
  firstNames: string;
  sex: "F" | "M";
  dateOfBirth: string;
  placeOfBirth: string;
  nationality: string;
  countryOfResidence: string;
  address: string;
  city: string;
  documentType: string;
  documentNumber: string;
  arrivalDate: string;
  departureDate: string;
  room: string;
};

export async function updateGuest(session: StaffSession, id: string, e: GuestEdit) {
  const lastName = e.lastName.toUpperCase();
  const documentNumber = e.documentNumber.toUpperCase();
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx`
      update guests set
        scanned_fields = array(
          select f from unnest(scanned_fields) f
          where (f <> 'lastName' or last_name = ${lastName})
            and (f <> 'firstNames' or first_names = ${e.firstNames})
            and (f <> 'sex' or sex = ${e.sex})
            and (f <> 'dateOfBirth' or date_of_birth = ${e.dateOfBirth}::date)
            and (f <> 'nationality' or nationality = ${e.nationality})
            and (f <> 'documentType' or document_type = ${e.documentType})
            and (f <> 'documentNumber' or document_number = ${documentNumber})
        ),
        last_name = ${lastName}, first_names = ${e.firstNames}, sex = ${e.sex}, date_of_birth = ${e.dateOfBirth},
        place_of_birth = ${e.placeOfBirth}, nationality = ${e.nationality}, country_of_residence = ${e.countryOfResidence},
        address = ${e.address}, city = ${e.city}, document_type = ${e.documentType}, document_number = ${documentNumber},
        arrival_date = ${e.arrivalDate}, departure_date = ${e.departureDate}, room = ${e.room}, updated_at = now()
      where id = ${id} and status <> 'declared' returning id`;
    if (rows.length) await audit(tx, session, "form_edited", "guest", id);
    return rows.length > 0;
  });
}

export type LinkRow = {
  id: string;
  token: string;
  type: "personal" | "public_qr";
  label: string;
  state: "sent" | "opened" | "used" | "expired" | "revoked" | "active";
  expiresAt: string | null;
  createdAt: string;
  createdBy: string | null;
};

type RawLink = {
  id: string;
  token: string;
  type: "personal" | "public_qr";
  label: string;
  status: string;
  expires_at: Date | null;
  opened_at: Date | null;
  created_at: Date;
  created_by_name: string | null;
};

function linkState(l: RawLink): LinkRow["state"] {
  if (l.status === "revoked") return "revoked";
  if (l.status === "used") return "used";
  if (l.expires_at && l.expires_at.getTime() < Date.now()) return "expired";
  if (l.type === "public_qr") return "active";
  return l.opened_at ? "opened" : "sent";
}

function mapLink(l: RawLink): LinkRow {
  return {
    id: l.id,
    token: l.token,
    type: l.type,
    label: l.label,
    state: linkState(l),
    expiresAt: l.expires_at?.toISOString() ?? null,
    createdAt: l.created_at.toISOString(),
    createdBy: l.created_by_name,
  };
}

export async function listLinks(session: StaffSession) {
  return withStaffNames(session, async (tx) => {
    const personal = (await tx<RawLink[]>`
      select l.*, u.name as created_by_name from checkin_links l left join users u on u.id = l.created_by
      where l.type = 'personal' order by l.created_at desc limit 30`).map(mapLink);
    let [qr] = await tx<RawLink[]>`
      select l.*, null as created_by_name from checkin_links l where l.type = 'public_qr' and l.status = 'active'
      order by l.created_at desc limit 1`;
    if (!qr) {
      [qr] = await tx<RawLink[]>`
        insert into checkin_links (property_id, token, type, created_by) values (${session.propertyId}, ${newLinkToken()}, 'public_qr', ${session.userId})
        returning *, null as created_by_name`;
    }
    const [{ qr_scans }] = await tx<{ qr_scans: number }[]>`
      select count(*)::int as qr_scans from checkin_sessions where link_id = ${qr.id} and submitted_at > now() - interval '7 days'`;
    return { personal, qr: mapLink(qr), qrFormsThisWeek: qr_scans };
  });
}

export async function propertyIsOpen(propertyId: string): Promise<boolean> {
  const [row] = await query((sql) => sql<{ s: string }[]>`select property_state(${propertyId}) as s`);
  return row.s === "active";
}

export async function createPersonalLink(session: StaffSession, label: string, expiryDays: number) {
  return withProperty(session.propertyId, async (tx) => {
    const token = newLinkToken();
    const expires = addDays(todayIso(), expiryDays);
    const [row] = await tx<{ id: string }[]>`
      insert into checkin_links (property_id, token, type, label, expires_at, created_by)
      values (${session.propertyId}, ${token}, 'personal', ${label.trim()}, (${expires}::date + interval '1 day' - interval '1 second') at time zone 'Africa/Casablanca', ${session.userId})
      returning id`;
    await audit(tx, session, "link_created", "link", row.id, { label: label.trim() });
    return { id: row.id, token };
  });
}

export async function revokeLink(session: StaffSession, id: string) {
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx`update checkin_links set status = 'revoked' where id = ${id} and status = 'active' returning type`;
    if (rows.length) await audit(tx, session, "link_revoked", "link", id);
    return rows.length > 0;
  });
}

export async function regeneratePublicQr(session: StaffSession) {
  return withProperty(session.propertyId, async (tx) => {
    await tx`update checkin_links set status = 'revoked' where type = 'public_qr' and status = 'active'`;
    const [row] = await tx<{ id: string }[]>`
      insert into checkin_links (property_id, token, type, created_by) values (${session.propertyId}, ${newLinkToken()}, 'public_qr', ${session.userId})
      returning id`;
    await audit(tx, session, "qr_regenerated", "link", row.id);
  });
}

export async function recentActivity(session: StaffSession, limit = 8) {
  return withStaffNames(session, async (tx) => {
    const rows = await tx<{ action: string; detail: Record<string, unknown>; created_at: Date; user_name: string | null; target_id: string }[]>`
      select a.action, a.detail, a.created_at, u.name as user_name, a.target_id
      from audit_log a left join users u on u.id = a.user_id
      where a.property_id = ${session.propertyId} and a.action in ('form_submitted', 'form_confirmed', 'form_rejected', 'link_created', 'qr_regenerated')
      order by a.created_at desc limit ${limit}`;
    return rows.map((r) => ({ ...r, created_at: r.created_at.toISOString() }));
  });
}

export type StdnEntry = {
  id: string;
  status: GuestStatus;
  room: string;
  lastName: string;
  firstNames: string;
  sex: string;
  dateOfBirth: string;
  placeOfBirth: string;
  nationality: string;
  countryOfResidence: string;
  address: string;
  city: string;
  occupation: string;
  purpose: string;
  documentType: string;
  documentNumber: string;
  arrivalDate: string;
  departureDate: string;
  adults: number;
  children: number;
  reference: string;
  swornAt: string;
  declaredAt: string | null;
};

export type StdnProperty = { name: string; address: string; city: string; phone: string; stdnNumber: string; kind: string };

type RawStdn = {
  id: string;
  status: GuestStatus;
  room: string;
  last_name: string;
  first_names: string;
  sex: string;
  date_of_birth: Date;
  place_of_birth: string;
  nationality: string;
  country_of_residence: string;
  address: string;
  city: string;
  occupation: string;
  purpose: string;
  document_type: string;
  document_number: string;
  arrival_date: Date;
  departure_date: Date;
  adults: number | null;
  children: number | null;
  reference_code: string | null;
  sworn_at: Date;
  declared_at: Date | null;
};

const STDN_SELECT = (tx: Tx) => tx`
  select g.id, g.status, g.room, g.last_name, g.first_names, g.sex, g.date_of_birth, g.place_of_birth, g.nationality,
         g.country_of_residence, g.address, g.city, g.occupation, g.purpose, g.document_type, g.document_number,
         g.arrival_date, g.departure_date, s.adults, s.children_under_18 as children, s.reference_code, g.sworn_at, g.declared_at
  from guests g left join checkin_sessions s on s.id = g.session_id`;

function mapStdn(r: RawStdn): StdnEntry {
  return {
    id: r.id,
    status: r.status,
    room: r.room,
    lastName: r.last_name,
    firstNames: r.first_names,
    sex: r.sex,
    dateOfBirth: toIsoDate(r.date_of_birth),
    placeOfBirth: r.place_of_birth,
    nationality: r.nationality,
    countryOfResidence: r.country_of_residence,
    address: r.address,
    city: r.city,
    occupation: r.occupation,
    purpose: r.purpose,
    documentType: r.document_type,
    documentNumber: r.document_number,
    arrivalDate: toIsoDate(r.arrival_date),
    departureDate: toIsoDate(r.departure_date),
    adults: r.adults ?? 1,
    children: r.children ?? 0,
    reference: r.reference_code ?? "",
    swornAt: r.sworn_at.toISOString(),
    declaredAt: r.declared_at?.toISOString() ?? null,
  };
}

export const STDN_MAX = 500;

export function parseGuestIds(value: string | null | undefined): string[] {
  return [...new Set((value ?? "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s)))].slice(0, STDN_MAX);
}

export async function stdnProperty(session: StaffSession): Promise<StdnProperty> {
  return withProperty(session.propertyId, async (tx) => {
    const [p] = await tx<{ name: string; address: string; city: string; phone: string; stdn_number: string; kind: string }[]>`
      select name, address, city, phone, stdn_number, kind from properties where id = ${session.propertyId}`;
    return { name: p.name, address: p.address, city: p.city, phone: p.phone, stdnNumber: p.stdn_number, kind: p.kind };
  });
}

export async function listStdn(session: StaffSession, which: "ready" | "declared"): Promise<StdnEntry[]> {
  return withProperty(session.propertyId, async (tx) => {
    const rows =
      which === "ready"
        ? await tx<RawStdn[]>`${STDN_SELECT(tx)} where g.status = 'confirmed' order by g.arrival_date, g.last_name, g.first_names limit ${STDN_MAX}`
        : await tx<RawStdn[]>`${STDN_SELECT(tx)} where g.status = 'declared' order by g.declared_at desc nulls last, g.arrival_date desc limit ${STDN_MAX}`;
    return rows.map(mapStdn);
  });
}

export async function stdnEntries(session: StaffSession, ids: string[]): Promise<StdnEntry[]> {
  if (!ids.length) return [];
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx<RawStdn[]>`${STDN_SELECT(tx)} where g.id = any(${ids}::uuid[]) and g.status in ('confirmed', 'declared') order by g.arrival_date, g.last_name, g.first_names`;
    return rows.map(mapStdn);
  });
}

export async function stdnSignatures(session: StaffSession, ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx<{ id: string; signature_png: string }[]>`select id, signature_png from guests where id = any(${ids}::uuid[])`;
    return Object.fromEntries(rows.map((r) => [r.id, r.signature_png]));
  });
}

export async function logStdnExport(session: StaffSession, kind: "file" | "bulletins", ids: string[]) {
  return withProperty(session.propertyId, (tx) => audit(tx, session, kind === "file" ? "stdn_file_downloaded" : "stdn_bulletins_printed", "guest", "", { count: ids.length, ids }));
}

export async function markDeclared(session: StaffSession, ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx`
      update guests set status = 'declared', declared_at = now(), declared_by = ${session.userId}, updated_at = now()
      where id = any(${ids}::uuid[]) and status = 'confirmed' returning id`;
    if (rows.length) await audit(tx, session, "forms_declared", "guest", "", { count: rows.length, ids: rows.map((r) => r.id) });
    return rows.length;
  });
}

export async function undeclare(session: StaffSession, id: string): Promise<boolean> {
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx`
      update guests set status = 'confirmed', declared_at = null, declared_by = null, updated_at = now()
      where id = ${id} and status = 'declared' returning id`;
    if (rows.length) await audit(tx, session, "form_undeclared", "guest", id);
    return rows.length > 0;
  });
}
