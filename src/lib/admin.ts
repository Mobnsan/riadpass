import "server-only";
import { hashPassword, temporaryPassword } from "./auth";
import { query } from "./db";
import type { PlanCode } from "./plans";

export type AdminOrganization = {
  id: string;
  name: string;
  plan: string;
  effectivePlan: string;
  trialEndsAt: Date | null;
  paidUntil: Date | null;
  suspendedAt: Date | null;
  createdAt: Date;
  ownerEmail: string | null;
  properties: number;
  staff: number;
  forms30d: number;
};

type Row = {
  id: string;
  name: string;
  plan: string;
  effective_plan: string;
  trial_ends_at: Date | null;
  paid_until: Date | null;
  suspended_at: Date | null;
  created_at: Date;
  owner_email: string | null;
  properties: number;
  staff: number;
  forms_30d: number;
};

export async function listOrganizations(): Promise<AdminOrganization[]> {
  const rows = await query((sql) => sql<Row[]>`select * from admin_list_organizations()`);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    plan: r.plan,
    effectivePlan: r.effective_plan,
    trialEndsAt: r.trial_ends_at,
    paidUntil: r.paid_until,
    suspendedAt: r.suspended_at,
    createdAt: r.created_at,
    ownerEmail: r.owner_email,
    properties: r.properties,
    staff: r.staff,
    forms30d: r.forms_30d,
  }));
}

export type AdminPerson = { id: string; name: string; email: string; role: string; emailVerified: boolean; google: boolean; hasPassword: boolean; createdAt: Date };
export type AdminProperty = { id: string; name: string; city: string; state: string; createdAt: Date };

export async function getOrganizationDetail(id: string) {
  const org = (await listOrganizations()).find((o) => o.id === id);
  if (!org) return null;
  const [people, properties] = await Promise.all([
    query((sql) =>
      sql<{ id: string; name: string; email: string; role: string; email_verified: boolean; google: boolean; has_password: boolean; created_at: Date }[]>`
        select * from admin_organization_people(${id})`,
    ),
    query((sql) => sql<{ id: string; name: string; city: string; state: string; created_at: Date }[]>`select * from admin_organization_properties(${id})`),
  ]);
  return {
    org,
    people: people.map(
      (p): AdminPerson => ({ id: p.id, name: p.name, email: p.email, role: p.role, emailVerified: p.email_verified, google: p.google, hasPassword: p.has_password, createdAt: p.created_at }),
    ),
    properties: properties.map((p): AdminProperty => ({ id: p.id, name: p.name, city: p.city, state: p.state, createdAt: p.created_at })),
  };
}

export async function updateOrganization(
  adminEmail: string,
  id: string,
  change: { plan: PlanCode; trialEndsAt: Date | null; paidUntil: Date | null; suspended: boolean; reason: string },
): Promise<boolean> {
  const [row] = await query(
    (sql) => sql<{ ok: boolean }[]>`
      select admin_update_organization(${adminEmail}, ${id}, ${change.plan}, ${change.trialEndsAt}, ${change.paidUntil}, ${change.suspended}, ${change.reason}) as ok`,
  );
  return row.ok;
}

export async function resetPasswordAsAdmin(adminEmail: string, userId: string): Promise<string | null> {
  const password = temporaryPassword();
  const hash = await hashPassword(password);
  const [row] = await query((sql) => sql<{ ok: boolean }[]>`select admin_reset_password(${adminEmail}, ${userId}, ${hash}) as ok`);
  return row.ok ? password : null;
}
