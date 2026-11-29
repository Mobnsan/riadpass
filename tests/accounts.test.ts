import { config } from "dotenv";
import { afterAll, describe, expect, it } from "vitest";
import { PLANS } from "../src/lib/plans";
import { type Query, runTransaction } from "../scripts/db-client";

config({ path: [".env.local", ".env"], quiet: true });

const app = process.env.APP_DATABASE_URL_UNPOOLED ?? process.env.APP_DATABASE_URL ?? "";
const owner = process.env.MIGRATION_DATABASE_URL ?? "";
const run = Date.now().toString(36);
const email = (who: string) => `${who}-${run}@tests.riadpass.test`;

async function one<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await runTransaction<T>(app, [{ text, params }]);
  return rows;
}

async function asOrg<T>(orgId: string, query: Query): Promise<T[]> {
  const results = await runTransaction<T>(app, [{ text: "select set_config('app.org_id', $1, true)", params: [orgId] }, query]);
  return results[1];
}

async function register(who: string, verified = false): Promise<string> {
  const [row] = await one<{ id: string | null }>("select register_user($1, $2, $3, $4, $5) as id", [who, email(who), "hash", null, verified]);
  return row.id as string;
}

async function onboard(userId: string, plan: string, trialDays = 14) {
  const rows = await one<{ organization_id: string; property_id: string }>(
    "select * from create_organization($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
    [userId, `Org ${run}`, plan, trialDays, "First riad", `first-${run}-${userId.slice(0, 8)}`, "Marrakech", "Medina", "", `qr-${run}-${userId.slice(0, 12)}`],
  );
  return rows[0];
}

async function addProperty(orgId: string, userId: string, name: string) {
  const [row] = await one<{ id: string | null }>("select add_property($1, $2, $3, $4, $5, $6, $7, $8) as id", [
    orgId, userId, name, `${name.toLowerCase().replace(/\W+/g, "-")}-${run}-${Math.random().toString(36).slice(2, 7)}`, "Fès", "", "", `qr-${run}-${Math.random().toString(36).slice(2, 12)}`,
  ]);
  return row.id;
}

async function state(propertyId: string): Promise<string> {
  const [row] = await one<{ s: string }>("select property_state($1) as s", [propertyId]);
  return row.s;
}

afterAll(async () => {
  await runTransaction(owner, [
    { text: "delete from organizations o where exists (select 1 from users u where u.organization_id = o.id and u.email like '%@tests.riadpass.test')" },
    { text: "delete from users where email like '%@tests.riadpass.test'" },
    { text: "delete from rate_limits where key like $1", params: [`test:${run}%`] },
  ]);
});

describe("plans in the database", () => {
  it("match the plans shown in the app", async () => {
    const rows = await one<{ code: string; name: string; max_properties: number | null; monthly_price_mad: number }>(
      "select code, name, max_properties, monthly_price_mad from plans order by sort",
    );
    expect(rows).toEqual(PLANS.map((p) => ({ code: p.code, name: p.name, max_properties: p.maxProperties, monthly_price_mad: p.monthlyPriceMad })));
  });
});

describe("sign-up", () => {
  it("creates a manager without an account yet", async () => {
    const id = await register("owner");
    const [ctx] = await one<{ role: string; organization_id: string | null; property_id: string | null }>(
      "select role, organization_id, property_id from staff_context($1, null)",
      [id],
    );
    expect(ctx).toEqual({ role: "manager", organization_id: null, property_id: null });
  });

  it("refuses an email that is already used, whatever the case", async () => {
    await register("twin");
    const [row] = await one<{ id: string | null }>("select register_user('X', $1, 'h', null, false) as id", [email("twin").toUpperCase()]);
    expect(row.id).toBeNull();
    const [used] = await one<{ used: boolean }>("select email_in_use($1) as used", [email("TWIN")]);
    expect(used.used).toBe(true);
  });

  it("creates the account, first property and reception QR in one step", async () => {
    const id = await register("starter");
    const created = await onboard(id, "basic");
    expect(created.organization_id).toBeTruthy();
    const [ctx] = await one<{ organization_id: string; property_id: string; property_count: number }>(
      "select organization_id, property_id, property_count from staff_context($1, null)",
      [id],
    );
    expect(ctx).toEqual({ organization_id: created.organization_id, property_id: created.property_id, property_count: 1 });
    const [org] = await asOrg<{ plan: string; in_trial: boolean }>(created.organization_id, {
      text: "select plan, trial_ends_at > now() + interval '13 days' as in_trial from organizations",
    });
    expect(org).toEqual({ plan: "basic", in_trial: true });
    expect(await state(created.property_id)).toBe("active");
  });

  it("cannot create a second account for the same manager", async () => {
    const id = await register("greedy");
    await onboard(id, "free");
    const again = await one("select * from create_organization($1, 'Two', 'free', 14, 'P', $2, '', '', '', $3)", [id, `two-${run}`, `qr-two-${run}`]);
    expect(again).toEqual([]);
  });

  it("does not link Google to an unverified email", async () => {
    await register("squatter", false);
    expect(await one("select * from find_user_for_google($1, $2)", [`sub-${run}`, email("squatter")])).toEqual([]);
  });
});

describe("plan limits", () => {
  it("stops a Free account at one property", async () => {
    const id = await register("freebie");
    const { organization_id } = await onboard(id, "free");
    expect(await addProperty(organization_id, id, "Second")).toBeNull();
  });

  it("lets a Basic trial add up to three properties", async () => {
    const id = await register("grower");
    const { organization_id } = await onboard(id, "basic");
    expect(await addProperty(organization_id, id, "Two")).toBeTruthy();
    expect(await addProperty(organization_id, id, "Three")).toBeTruthy();
    expect(await addProperty(organization_id, id, "Four")).toBeNull();
  });

  it("pauses extra properties when the trial ends unpaid, and only those", async () => {
    const id = await register("lapsed");
    const { organization_id, property_id } = await onboard(id, "pro");
    const second = (await addProperty(organization_id, id, "Second")) as string;
    await one("select admin_update_organization('tests', $1, 'pro', now() - interval '1 day', null, false, '')", [organization_id]);
    expect(await state(property_id)).toBe("active");
    expect(await state(second)).toBe("locked");
    expect(await addProperty(organization_id, id, "Third")).toBeNull();
    await one("select admin_update_organization('tests', $1, 'pro', now() - interval '1 day', now() + interval '30 days', false, '')", [organization_id]);
    expect(await state(second)).toBe("active");
  });

  it("pauses everything when an account is suspended", async () => {
    const id = await register("suspended");
    const { organization_id, property_id } = await onboard(id, "free");
    await one("select admin_update_organization('tests', $1, 'free', null, null, true, 'Unpaid')", [organization_id]);
    expect(await state(property_id)).toBe("suspended");
    expect(await addProperty(organization_id, id, "More")).toBeNull();
  });

  it("only lets a manager of the account add properties", async () => {
    const a = await register("manager-a");
    const b = await register("manager-b");
    const orgA = await onboard(a, "scale");
    await onboard(b, "scale");
    expect(await addProperty(orgA.organization_id, b, "Intruder")).toBeNull();
  });
});

describe("account isolation", () => {
  it("shows an account only its own people and properties", async () => {
    const a = await register("iso-a");
    const b = await register("iso-b");
    const orgA = await onboard(a, "free");
    const orgB = await onboard(b, "free");
    const people = await asOrg<{ email: string }>(orgA.organization_id, { text: "select email from users" });
    expect(people.map((p) => p.email)).toEqual([email("iso-a")]);
    const props = await asOrg<{ id: string }>(orgA.organization_id, { text: "select id from properties" });
    expect(props.map((p) => p.id)).toEqual([orgA.property_id]);
    const orgs = await asOrg<{ id: string }>(orgA.organization_id, { text: "select id from organizations" });
    expect(orgs.map((o) => o.id)).toEqual([orgA.organization_id]);
    await expect(
      asOrg(orgA.organization_id, { text: "insert into user_properties (user_id, property_id) values ($1, $2)", params: [a, orgB.property_id] }),
    ).rejects.toThrow(/row-level security/);
  });

  it("does not let staff change their plan or trial directly", async () => {
    const a = await register("cheater");
    const { organization_id } = await onboard(a, "free");
    await expect(
      asOrg(organization_id, { text: "update organizations set plan = 'scale', paid_until = now() + interval '10 years'" }),
    ).rejects.toThrow(/permission denied/);
  });

  it("only gives a receptionist the properties they are assigned to", async () => {
    const m = await register("boss");
    const { organization_id, property_id } = await onboard(m, "basic");
    const second = (await addProperty(organization_id, m, "Other")) as string;
    const [receptionist] = await asOrg<{ id: string }>(organization_id, {
      text: "insert into users (organization_id, name, email, password_hash, role) values ($1, 'Desk', $2, 'h', 'receptionist') returning id",
      params: [organization_id, email("desk")],
    });
    await asOrg(organization_id, { text: "insert into user_properties (user_id, property_id) values ($1, $2)", params: [receptionist.id, property_id] });
    const [ctx] = await one<{ property_id: string; property_count: number }>("select property_id, property_count from staff_context($1, $2)", [receptionist.id, second]);
    expect(ctx).toEqual({ property_id, property_count: 1 });
    const [boss] = await one<{ property_id: string; property_count: number }>("select property_id, property_count from staff_context($1, $2)", [m, second]);
    expect(boss).toEqual({ property_id: second, property_count: 2 });
  });
});

describe("password reset", () => {
  it("only resets when the verified email matches the account", async () => {
    const id = await register("forgetful");
    expect(await one("select * from reset_password($1, $2, 'newhash')", [id, email("someone-else")])).toEqual([]);
    const [row] = await one<{ user_id: string; role: string }>("select user_id, role from reset_password($1, $2, 'newhash')", [id, email("FORGETFUL")]);
    expect(row).toEqual({ user_id: id, role: "manager" });
  });

  it("finds accounts by email for Google verification, ignoring case", async () => {
    const id = await register("lookup");
    expect(await one("select user_id from find_user_for_reset($1)", [email("LOOKUP")])).toEqual([{ user_id: id }]);
    expect(await one("select user_id from find_user_for_reset($1)", [email("nobody-here")])).toEqual([]);
  });
});

describe("rate limiting", () => {
  it("allows a burst up to the limit, then blocks until cleared", async () => {
    const key = `test:${run}:login`;
    const results: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const [row] = await one<{ ok: boolean }>("select hit_rate_limit($1, 3, 600) as ok", [key]);
      results.push(row.ok);
    }
    expect(results).toEqual([true, true, true, false]);
    await one("select clear_rate_limit($1)", [key]);
    const [row] = await one<{ ok: boolean }>("select hit_rate_limit($1, 3, 600) as ok", [key]);
    expect(row.ok).toBe(true);
  });
});
