import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runTransaction } from "../scripts/db-client";

config({ path: [".env.local", ".env"], quiet: true });

const app = process.env.APP_DATABASE_URL_UNPOOLED ?? process.env.APP_DATABASE_URL ?? "";
const owner = process.env.MIGRATION_DATABASE_URL ?? "";
const run = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const email = `refresh-${run}@tests.riadpass.test`;
let user = "";
let n = 0;
const token = () => `hash-${run}-${n++}`;

async function one<T>(url: string, text: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await runTransaction<T>(url, [{ text, params }]);
  return rows;
}

type Rotated = { user_id: string; property_id: string | null; persistent: boolean; lifetime_seconds: number; rotated: boolean };

const issue = (hash: string, seconds = 3600, persistent = true) =>
  one<{ e: string | null }>(app, "select issue_refresh_token($1, $2, null, $3, $4) as e", [user, hash, persistent, seconds]);
const rotate = (hash: string, next: string) => one<Rotated>(app, "select * from rotate_refresh_token($1, $2)", [hash, next]);

beforeAll(async () => {
  const [row] = await one<{ id: string }>(app, "select register_user($1, $2, $3, null, false) as id", ["Refresh Test", email, "x"]);
  user = row.id;
});

afterAll(async () => {
  await one(owner, "delete from users where email = $1", [email]);
});

describe("refresh tokens", () => {
  it("are invisible to the app role except through the functions", async () => {
    await expect(one(app, "select * from refresh_tokens")).rejects.toThrow(/permission denied/);
  });

  it("are not issued for unknown users", async () => {
    const [row] = await one<{ e: string | null }>(app, "select issue_refresh_token(gen_random_uuid(), $1, null, true, 60) as e", [token()]);
    expect(row.e).toBeNull();
  });

  it("rotate into a new token that works, and remember the lifetime", async () => {
    const first = token();
    const second = token();
    await issue(first, 7200, false);
    const [row] = await rotate(first, second);
    expect(row).toMatchObject({ user_id: user, rotated: true, persistent: false, lifetime_seconds: 7200 });
    const [again] = await rotate(second, token());
    expect(again.rotated).toBe(true);
  });

  it("accept a just-used token once more without rotating, for parallel requests", async () => {
    const first = token();
    await issue(first);
    await rotate(first, token());
    const [late] = await rotate(first, token());
    expect(late).toMatchObject({ user_id: user, rotated: false });
  });

  it("treat an old reused token as stolen and cancel the whole family", async () => {
    const first = token();
    const second = token();
    await issue(first);
    await rotate(first, second);
    await one(owner, "update refresh_tokens set used_at = now() - interval '5 minutes' where token_hash = $1", [first]);
    expect(await rotate(first, token())).toEqual([]);
    expect(await rotate(second, token())).toEqual([]);
  });

  it("stop working once expired", async () => {
    const first = token();
    await issue(first);
    await one(owner, "update refresh_tokens set expires_at = now() - interval '1 second' where token_hash = $1", [first]);
    expect(await rotate(first, token())).toEqual([]);
  });

  it("can be cancelled for one device", async () => {
    const first = token();
    await issue(first);
    await one(app, "select revoke_refresh_family($1)", [first]);
    expect(await rotate(first, token())).toEqual([]);
  });

  it("can sign out every other device but keep this one", async () => {
    const mine = token();
    const phone = token();
    const laptop = token();
    await Promise.all([issue(mine), issue(phone), issue(laptop)]);
    const [{ n: others }] = await one<{ n: number }>(app, "select user_signed_in_devices($1) - 1 as n", [user]);
    expect(others).toBeGreaterThanOrEqual(2);
    const [{ gone }] = await one<{ gone: number }>(app, "select revoke_user_refresh_tokens($1, $2) as gone", [user, mine]);
    expect(gone).toBeGreaterThanOrEqual(2);
    expect(await rotate(phone, token())).toEqual([]);
    expect(await rotate(laptop, token())).toEqual([]);
    expect((await rotate(mine, token()))[0]?.rotated).toBe(true);
  });

  it("are all cancelled when the password changes", async () => {
    const first = token();
    await issue(first);
    await one(owner, "update users set password_hash = 'changed' where id = $1", [user]);
    expect(await rotate(first, token())).toEqual([]);
  });

  it("follow the property the user switched to", async () => {
    const first = token();
    const second = token();
    const property = "00000000-0000-4000-8000-000000000001";
    await issue(first);
    await one(app, "select set_refresh_property($1, $2)", [first, property]);
    const [row] = await rotate(first, second);
    expect(row.property_id).toBe(property);
  });
});
