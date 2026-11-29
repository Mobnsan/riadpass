import { type Translate, translator } from "./ui-lang";

const COMMON_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.fr",
  "hotmail.com",
  "hotmail.fr",
  "outlook.com",
  "outlook.fr",
  "live.com",
  "live.fr",
  "msn.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "gmx.com",
  "gmx.fr",
  "gmx.de",
  "proton.me",
  "protonmail.com",
  "menara.ma",
  "orange.fr",
  "free.fr",
  "laposte.net",
  "wanadoo.fr",
  "sfr.fr",
];

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamailblock.com",
  "sharklasers.com",
  "grr.la",
  "pokemail.net",
  "spam4.me",
  "10minutemail.com",
  "10minutemail.net",
  "temp-mail.org",
  "temp-mail.io",
  "tempmail.com",
  "tempmail.net",
  "tempail.com",
  "tempr.email",
  "mytemp.email",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "trashmail.com",
  "trashmail.de",
  "getnada.com",
  "dispostable.com",
  "maildrop.cc",
  "throwawaymail.com",
  "fakeinbox.com",
  "mailnesia.com",
  "mintemail.com",
  "emailondeck.com",
  "moakt.com",
  "mohmal.com",
  "burnermail.io",
  "spamgourmet.com",
  "mailcatch.com",
  "inboxkitten.com",
  "mail.tm",
  "mail.gw",
  "discard.email",
  "mailpoof.com",
  "getairmail.com",
  "emailfake.com",
  "crazymailing.com",
]);

export type EmailVerdict =
  | { ok: true }
  | { ok: false; reason: "typo"; suggestion: string }
  | { ok: false; reason: "disposable" | "no_mail" };

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

export function suggestDomain(domain: string): string | null {
  if (COMMON_DOMAINS.includes(domain)) return null;
  let best: string | null = null;
  for (const known of COMMON_DOMAINS) {
    if (distance(domain, known) === 1) {
      if (best) return null;
      best = known;
    }
  }
  return best;
}

export function isDisposableDomain(domain: string): boolean {
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i++) if (DISPOSABLE_DOMAINS.has(parts.slice(i).join("."))) return true;
  return false;
}

export async function domainReceivesMail(domain: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { Status: number; Answer?: { type: number; data: string }[] };
    if (body.Status === 3) return false;
    if (body.Status !== 0) return null;
    const mx = (body.Answer ?? []).filter((a) => a.type === 15).map((a) => a.data.trim().split(/\s+/)[1] ?? "");
    return mx.some((host) => host !== "." && host !== "");
  } catch {
    return null;
  }
}

function testDomains(): string[] {
  return (process.env.TEST_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

export async function checkEmail(email: string, options: { allowTypo?: boolean } = {}): Promise<EmailVerdict> {
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  if (testDomains().includes(domain)) return { ok: true };
  if (isDisposableDomain(domain)) return { ok: false, reason: "disposable" };
  if (!options.allowTypo) {
    const suggestion = suggestDomain(domain);
    if (suggestion) return { ok: false, reason: "typo", suggestion: `${local}@${suggestion}` };
  }
  if ((await domainReceivesMail(domain)) === false) {
    const suggestion = suggestDomain(domain);
    return suggestion ? { ok: false, reason: "typo", suggestion: `${local}@${suggestion}` } : { ok: false, reason: "no_mail" };
  }
  return { ok: true };
}

export function emailProblem(verdict: EmailVerdict, t: Translate = translator("en")): string | null {
  if (verdict.ok) return null;
  if (verdict.reason === "typo") return t("Did you mean {suggestion}? Fix it, or submit again to keep what you typed.", { suggestion: verdict.suggestion });
  if (verdict.reason === "disposable") return t("Use a permanent email address, not a temporary inbox.");
  return t("This email address can't receive mail. Check the part after the @.");
}
