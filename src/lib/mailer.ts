import "server-only";
import { query } from "./db";

export type Mail = { to: string; subject: string; text: string; html: string };
export type MailProvider = "resend" | "brevo" | "cloudflare" | "outbox";
export type SendResult = { ok: true; provider: MailProvider } | { ok: false; provider: MailProvider | "none"; error: string };

const DEFAULT_FROM = "RiadPass <no-reply@riadpass.fromza.com>";

export function mailProvider(): MailProvider | null {
  if (process.env.MAIL_OUTBOX === "1") return "outbox";
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.BREVO_API_KEY) return "brevo";
  if (process.env.CF_EMAIL_API_TOKEN && process.env.CF_EMAIL_ACCOUNT_ID) return "cloudflare";
  return null;
}

export function mailReady(): boolean {
  return mailProvider() !== null;
}

export function sender(value = process.env.MAIL_FROM || DEFAULT_FROM): { name: string; address: string } {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].replace(/^"|"$/g, "") || "RiadPass", address: match[2].trim() };
  return { name: "RiadPass", address: value.trim() };
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<string | null> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  if (res.ok) return null;
  const detail = await res.text().catch(() => "");
  return `${res.status} ${detail.slice(0, 200)}`;
}

async function deliver(provider: MailProvider, mail: Mail): Promise<string | null> {
  const from = sender();
  switch (provider) {
    case "outbox":
      await query((sql) => sql`select capture_test_email(${mail.to}, ${mail.subject}, ${mail.text})`);
      return null;
    case "resend":
      return post("https://api.resend.com/emails", { authorization: `Bearer ${process.env.RESEND_API_KEY}` }, {
        from: `${from.name} <${from.address}>`,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
    case "brevo":
      return post("https://api.brevo.com/v3/smtp/email", { "api-key": process.env.BREVO_API_KEY ?? "" }, {
        sender: { name: from.name, email: from.address },
        to: [{ email: mail.to }],
        subject: mail.subject,
        textContent: mail.text,
        htmlContent: mail.html,
      });
    case "cloudflare":
      return post(
        `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_EMAIL_ACCOUNT_ID}/email/sending/send`,
        { authorization: `Bearer ${process.env.CF_EMAIL_API_TOKEN}` },
        { from: { address: from.address, name: from.name }, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html },
      );
  }
}

export async function sendMail(mail: Mail, log: { userId: string | null; purpose: string }): Promise<SendResult> {
  const provider = mailProvider();
  if (!provider) return { ok: false, provider: "none", error: "not configured" };
  let error: string | null;
  try {
    error = await deliver(provider, mail);
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }
  await query((sql) => sql`select log_email(${log.userId}, ${log.purpose}, ${provider}, ${error === null}, ${error ?? ""})`).catch(() => {});
  if (error !== null) {
    console.error(`email via ${provider} failed: ${error}`);
    return { ok: false, provider, error };
  }
  return { ok: true, provider };
}
