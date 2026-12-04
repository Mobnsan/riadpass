import "server-only";
import type { Role, StaffSession } from "./auth";
import { hashPassword, temporaryPassword } from "./auth";
import { query, withOrg } from "./db";
import { type Billing, billingStatus, type PlanCode, TRIAL_DAYS } from "./plans";
import { newLinkToken } from "./tokens";
import { setupSteps } from "./property-setup";

export type PropertyState = "active" | "locked" | "suspended" | "missing";

export type PropertyListItem = {
  id: string;
  name: string;
  city: string;
  address: string;
  coverImage: string;
  state: PropertyState;
  toReview: number;
  staff: number;
  current: boolean;
};

export type PropertySettings = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  stdnNumber: string;
  languages: string[];
  qrHourlyLimit: number;
  linkExpiryDays: number;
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

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: Role;
  google: boolean;
  hasPassword: boolean;
  mustChangePassword: boolean;
  propertyIds: string[];
  createdAt: string;
};

export function slugify(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, "0")).join("");
  return `${base || "property"}-${suffix}`;
}

export async function propertyState(propertyId: string): Promise<PropertyState> {
  const [row] = await query((sql) => sql<{ s: PropertyState }[]>`select property_state(${propertyId}) as s`);
  return row.s;
}

export async function getBilling(session: StaffSession): Promise<Billing & { propertyCount: number }> {
  return withOrg(session.orgId, async (tx) => {
    const [org] = await tx<{ plan: string; trial_ends_at: Date | null; paid_until: Date | null; properties: number }[]>`
      select plan, trial_ends_at, paid_until, (select count(*)::int from properties) as properties from organizations where id = ${session.orgId}`;
    return { ...billingStatus(org.plan, org.trial_ends_at, org.paid_until), propertyCount: org.properties };
  });
}

export async function listProperties(session: StaffSession): Promise<PropertyListItem[]> {
  return withOrg(session.orgId, async (tx) => {
    const rows = await tx<
      { id: string; name: string; city: string; address: string; cover_image: string; state: PropertyState; to_review: number; staff: number }[]
    >`
      select p.id, p.name, p.city, p.address, p.cover_image, property_state(p.id) as state,
        (select count(*)::int from guests g where g.property_id = p.id and g.status = 'to_review') as to_review,
        (select count(*)::int from user_properties up join users u on u.id = up.user_id where up.property_id = p.id and u.role = 'receptionist') as staff
      from properties p
      where ${session.role === "manager"} or exists (select 1 from user_properties up where up.user_id = ${session.userId} and up.property_id = p.id)
      order by p.created_at, p.id`;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      city: r.city,
      address: r.address,
      coverImage: r.cover_image,
      state: r.state,
      toReview: r.to_review,
      staff: r.staff,
      current: r.id === session.propertyId,
    }));
  });
}

type SettingsRow = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  stdn_number: string;
  languages: string[];
  qr_hourly_limit: number;
  link_expiry_days: number;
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
};

export async function getPropertySettings(session: StaffSession, propertyId: string): Promise<PropertySettings | null> {
  const [row] = await withOrg(session.orgId, (tx) =>
    tx<SettingsRow[]>`
      select id, name, address, city, phone, stdn_number, languages, qr_hourly_limit, link_expiry_days, kind, description, rooms,
        check_in_from, check_out_until, email, website, whatsapp, wifi_name, wifi_password, house_rules, amenities
      from properties where id = ${propertyId}`,
  );
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    city: row.city,
    phone: row.phone,
    stdnNumber: row.stdn_number,
    languages: row.languages,
    qrHourlyLimit: row.qr_hourly_limit,
    linkExpiryDays: row.link_expiry_days,
    kind: row.kind,
    description: row.description,
    rooms: row.rooms,
    checkInFrom: row.check_in_from,
    checkOutUntil: row.check_out_until,
    email: row.email,
    website: row.website,
    whatsapp: row.whatsapp,
    wifiName: row.wifi_name,
    wifiPassword: row.wifi_password,
    houseRules: row.house_rules,
    amenities: row.amenities,
  };
}

export async function updatePropertySettings(session: StaffSession, s: PropertySettings): Promise<boolean> {
  return withOrg(
    session.orgId,
    async (tx) => {
      const rows = await tx`
        update properties set name = ${s.name}, address = ${s.address}, city = ${s.city}, phone = ${s.phone}, stdn_number = ${s.stdnNumber},
          languages = ${s.languages}, qr_hourly_limit = ${s.qrHourlyLimit}, link_expiry_days = ${s.linkExpiryDays},
          kind = ${s.kind}, description = ${s.description}, rooms = ${s.rooms}, check_in_from = ${s.checkInFrom}, check_out_until = ${s.checkOutUntil},
          email = ${s.email}, website = ${s.website}, whatsapp = ${s.whatsapp}, wifi_name = ${s.wifiName}, wifi_password = ${s.wifiPassword},
          house_rules = ${s.houseRules}, amenities = ${s.amenities}
        where id = ${s.id} returning id`;
      if (rows.length === 0) return false;
      await tx`
        insert into audit_log (property_id, organization_id, user_id, action, target_type, target_id, detail)
        values (${s.id}, ${session.orgId}, ${session.userId}, 'property_updated', 'property', ${s.id}, ${tx.json({ name: s.name })})`;
      return true;
    },
    s.id,
  );
}

export type NewProperty = { name: string; city: string; address: string; phone: string };

export async function addProperty(session: StaffSession, p: NewProperty): Promise<string | null> {
  const [row] = await query(
    (sql) => sql<{ id: string | null }[]>`
      select add_property(${session.orgId}, ${session.userId}, ${p.name}, ${slugify(p.name)}, ${p.city}, ${p.address}, ${p.phone}, ${newLinkToken()}) as id`,
  );
  return row.id;
}

export async function createOrganization(
  userId: string,
  input: { organizationName: string; plan: PlanCode } & NewProperty,
): Promise<{ organizationId: string; propertyId: string } | null> {
  const [row] = await query(
    (sql) => sql<{ organization_id: string; property_id: string }[]>`
      select * from create_organization(${userId}, ${input.organizationName}, ${input.plan}, ${TRIAL_DAYS},
        ${input.name}, ${slugify(input.name)}, ${input.city}, ${input.address}, ${input.phone}, ${newLinkToken()})`,
  );
  return row ? { organizationId: row.organization_id, propertyId: row.property_id } : null;
}

export async function choosePlan(session: StaffSession, plan: PlanCode): Promise<boolean> {
  const [row] = await query((sql) => sql<{ ok: boolean }[]>`select choose_plan(${session.orgId}, ${session.userId}, ${plan}, ${TRIAL_DAYS}) as ok`);
  return row.ok;
}

export async function renameOrganization(session: StaffSession, name: string): Promise<void> {
  await withOrg(session.orgId, (tx) => tx`update organizations set name = ${name} where id = ${session.orgId}`);
}

export async function listTeam(session: StaffSession): Promise<TeamMember[]> {
  return withOrg(session.orgId, async (tx) => {
    const rows = await tx<
      { id: string; name: string; email: string; role: Role; google: boolean; has_password: boolean; must_change_password: boolean; property_ids: string[]; created_at: Date }[]
    >`
      select u.id, u.name, u.email, u.role, u.google_sub is not null as google, u.password_hash is not null as has_password, u.must_change_password,
        coalesce(array_agg(up.property_id) filter (where up.property_id is not null), '{}') as property_ids, u.created_at
      from users u left join user_properties up on up.user_id = u.id
      group by u.id
      order by u.role desc, u.created_at`;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      google: r.google,
      hasPassword: r.has_password,
      mustChangePassword: r.must_change_password,
      propertyIds: r.property_ids,
      createdAt: r.created_at.toISOString(),
    }));
  });
}

export type AddMemberResult = { ok: true; password: string } | { ok: false; error: "email_taken" | "no_property" };

export async function addTeamMember(
  session: StaffSession,
  input: { name: string; email: string; role: Role; propertyIds: string[] },
): Promise<AddMemberResult> {
  if (input.role === "receptionist" && input.propertyIds.length === 0) return { ok: false, error: "no_property" };
  const [taken] = await query((sql) => sql<{ used: boolean }[]>`select email_in_use(${input.email}) as used`);
  if (taken.used) return { ok: false, error: "email_taken" };
  const password = temporaryPassword();
  const hash = await hashPassword(password);
  try {
    await withOrg(session.orgId, async (tx) => {
      const [user] = await tx<{ id: string }[]>`
        insert into users (organization_id, name, email, password_hash, role, must_change_password, ui_language)
        values (${session.orgId}, ${input.name}, ${input.email.toLowerCase()}, ${hash}, ${input.role}, true, ${session.uiLang}) returning id`;
      const properties = await tx<{ id: string }[]>`select id from properties where id = any(${input.propertyIds}::uuid[])`;
      for (const p of properties) await tx`insert into user_properties (user_id, property_id) values (${user.id}, ${p.id})`;
      await tx`
        insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
        values (${session.orgId}, ${session.userId}, 'staff_added', 'user', ${user.id}, ${tx.json({ email: input.email, role: input.role })})`;
    });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return { ok: false, error: "email_taken" };
    throw error;
  }
  return { ok: true, password };
}

export async function setMemberAccess(session: StaffSession, userId: string, role: Role, propertyIds: string[]): Promise<boolean> {
  if (userId === session.userId) return false;
  return withOrg(session.orgId, async (tx) => {
    const rows = await tx`update users set role = ${role} where id = ${userId} returning id`;
    if (rows.length === 0) return false;
    await tx`delete from user_properties where user_id = ${userId}`;
    const properties = await tx<{ id: string }[]>`select id from properties where id = any(${propertyIds}::uuid[])`;
    for (const p of properties) await tx`insert into user_properties (user_id, property_id) values (${userId}, ${p.id})`;
    await tx`
      insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
      values (${session.orgId}, ${session.userId}, 'staff_access_changed', 'user', ${userId}, ${tx.json({ role, properties: properties.length })})`;
    return true;
  });
}

export async function resetMemberPassword(session: StaffSession, userId: string): Promise<string | null> {
  if (userId === session.userId) return null;
  const password = temporaryPassword();
  const hash = await hashPassword(password);
  const done = await withOrg(session.orgId, async (tx) => {
    const rows = await tx`update users set password_hash = ${hash}, must_change_password = true where id = ${userId} returning id`;
    if (rows.length === 0) return false;
    await tx`
      insert into audit_log (organization_id, user_id, action, target_type, target_id)
      values (${session.orgId}, ${session.userId}, 'staff_password_reset', 'user', ${userId})`;
    return true;
  });
  return done ? password : null;
}

export async function removeMember(session: StaffSession, userId: string): Promise<boolean> {
  if (userId === session.userId) return false;
  return withOrg(session.orgId, async (tx) => {
    const managers = await tx<{ n: number }[]>`select count(*)::int as n from users where role = 'manager' and id <> ${userId}`;
    if (managers[0].n === 0) return false;
    const rows = await tx<{ email: string }[]>`delete from users where id = ${userId} returning email`;
    if (rows.length === 0) return false;
    await tx`
      insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
      values (${session.orgId}, ${session.userId}, 'staff_removed', 'user', ${userId}, ${tx.json({ email: rows[0].email })})`;
    return true;
  });
}

export async function propertySetupProgress(session: StaffSession): Promise<{ done: number; total: number; propertyId: string; name: string } | null> {
  if (session.role !== "manager") return null;
  const settings = await getPropertySettings(session, session.propertyId);
  if (!settings) return null;
  const [photos] = await withOrg(
    session.orgId,
    (tx) => tx<{ n: number; cover: boolean }[]>`
      select count(*)::int as n, bool_or(p.cover_image <> '' and p.cover_image like '%' || ph.storage_key) as cover
      from property_photos ph join properties p on p.id = ph.property_id where ph.property_id = ${session.propertyId}`,
    session.propertyId,
  );
  const steps = setupSteps({ ...settings, photoCount: photos?.n ?? 0, hasCover: !!photos?.cover });
  return { done: steps.filter((s) => s.done).length, total: steps.length, propertyId: settings.id, name: settings.name };
}
