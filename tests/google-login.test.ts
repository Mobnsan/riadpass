import { config } from "dotenv";
import { afterAll, describe, expect, it } from "vitest";
import { runTransaction } from "../scripts/db-client";

config({ path: [".env.local", ".env"], quiet: true });

const url = process.env.APP_DATABASE_URL_UNPOOLED ?? process.env.APP_DATABASE_URL ?? "";
const run = `test-${Date.now()}`;
let organization = "";

async function googleLogin(sub: string, email: string) {
  const [rows] = await runTransaction<{ name: string; role: string; organization_id: string }>(url, [
    { text: "select name, role, organization_id from find_user_for_google($1, $2)", params: [sub, email] },
  ]);
  if (rows[0]) organization = rows[0].organization_id;
  return rows.map(({ name, role }) => ({ name, role }));
}

afterAll(async () => {
  await runTransaction(url, [
    { text: "select set_config('app.org_id', $1, true)", params: [organization] },
    { text: "update users set google_sub = null where google_sub like 'test-%'" },
    { text: "delete from audit_log where action = 'google_linked' and detail->>'how' = 'matching email' and created_at > now() - interval '1 hour'" },
  ]);
});

describe("Google sign-in in the database", () => {
  it("finds nobody for an unknown Google account", async () => {
    expect(await googleLogin(`${run}-nobody`, "stranger@example.com")).toEqual([]);
  });

  it("does not let a receptionist in with Google", async () => {
    expect(await googleLogin(`${run}-salma`, "salma@dar-zitoun.test")).toEqual([]);
    expect(await googleLogin(`${run}-salma`, "salma@dar-zitoun.test")).toEqual([]);
  });

  it("connects a manager by verified email, ignoring case", async () => {
    expect(await googleLogin(`${run}-karim`, "KARIM@dar-zitoun.test")).toEqual([{ name: "Karim Benali", role: "manager" }]);
  });

  it("recognises the same Google account next time, even if its email changed", async () => {
    expect(await googleLogin(`${run}-karim`, "karim.new@gmail.com")).toEqual([{ name: "Karim Benali", role: "manager" }]);
  });

  it("does not let a second Google account take over a connected manager", async () => {
    expect(await googleLogin(`${run}-attacker`, "karim@dar-zitoun.test")).toEqual([]);
  });

  it("records the connection in the audit log", async () => {
    const [, rows] = await runTransaction<{ n: number }>(url, [
      { text: "select set_config('app.org_id', $1, true)", params: [organization] },
      { text: "select count(*)::int as n from audit_log where action = 'google_linked' and created_at > now() - interval '5 minutes'" },
    ]);
    expect(rows[0].n).toBeGreaterThanOrEqual(1);
  });

  it("cannot be called to read users directly by the app role", async () => {
    const [rows] = await runTransaction<{ n: number }>(url, [{ text: "select count(*)::int as n from users" }]);
    expect(rows[0].n).toBe(0);
  });
});
