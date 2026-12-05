export type CodePurpose = "verify" | "reset";
type Lang = "fr" | "en" | "ar";

const COPY: Record<Lang, Record<CodePurpose, { subject: string; lead: string }> & { hello: string; expires: string; ignore: string; noReply: string }> = {
  fr: {
    verify: { subject: "{code} est votre code RiadPass", lead: "Voici votre code pour confirmer votre adresse e-mail :" },
    reset: { subject: "{code} pour réinitialiser votre mot de passe RiadPass", lead: "Voici votre code pour choisir un nouveau mot de passe :" },
    hello: "Bonjour {name},",
    expires: "Ce code expire dans {minutes} minutes. Ne le partagez avec personne : l’équipe RiadPass ne vous le demandera jamais.",
    ignore: "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail. Votre compte reste protégé.",
    noReply: "E-mail automatique envoyé parce qu’un code a été demandé pour cette adresse. Nous n’envoyons jamais de publicité.",
  },
  en: {
    verify: { subject: "{code} is your RiadPass code", lead: "Here is your code to confirm your email address:" },
    reset: { subject: "{code} to reset your RiadPass password", lead: "Here is your code to choose a new password:" },
    hello: "Hello {name},",
    expires: "This code expires in {minutes} minutes. Don’t share it with anyone: the RiadPass team will never ask for it.",
    ignore: "If you didn’t ask for this, ignore this email. Your account is still safe.",
    noReply: "Automatic email, sent because a code was requested for this address. We never send advertising.",
  },
  ar: {
    verify: { subject: "{code} هو رمز RiadPass الخاص بك", lead: "هذا هو رمز تأكيد بريدك الإلكتروني:" },
    reset: { subject: "{code} لإعادة تعيين كلمة مرور RiadPass", lead: "هذا هو الرمز لاختيار كلمة مرور جديدة:" },
    hello: "مرحبًا {name}،",
    expires: "تنتهي صلاحية هذا الرمز بعد {minutes} دقائق. لا تشاركه مع أحد: فريق RiadPass لن يطلبه منك أبدًا.",
    ignore: "إذا لم تطلب هذا، تجاهل هذه الرسالة. حسابك ما زال محميًا.",
    noReply: "رسالة تلقائية أُرسلت لأن رمزًا طُلب لهذا العنوان. لا نرسل أي إعلانات أبدًا.",
  },
};

function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

export function codeEmail({ purpose, code, name, lang, minutes }: { purpose: CodePurpose; code: string; name: string; lang: string | null; minutes: number }) {
  const l: Lang = lang === "en" || lang === "ar" ? lang : "fr";
  const c = COPY[l];
  const first = name.trim().split(/\s+/)[0] || name;
  const vars = { code, name: first, minutes };
  const subject = fill(c[purpose].subject, vars);
  const hello = fill(c.hello, vars);
  const expires = fill(c.expires, vars);
  const text = [hello, "", c[purpose].lead, "", code, "", expires, "", c.ignore, "", "RiadPass", c.noReply].join("\n");
  const dir = l === "ar" ? "rtl" : "ltr";
  const html = `<!doctype html><html lang="${l}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f6f1ea;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2b211a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:14px;border:1px solid #e8dccd">
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:700;color:#9a4a2b">RiadPass</td></tr>
<tr><td dir="${dir}" style="padding:8px 28px 0;font-size:15px;line-height:1.55">
<p style="margin:0 0 12px">${escapeHtml(hello)}</p>
<p style="margin:0 0 16px">${escapeHtml(c[purpose].lead)}</p>
<p dir="ltr" style="margin:0 0 16px;text-align:center;font-size:34px;letter-spacing:8px;font-weight:700;font-family:ui-monospace,Menlo,Consolas,monospace;background:#f6f1ea;border-radius:10px;padding:14px 0;color:#2b211a">${code}</p>
<p style="margin:0 0 12px;color:#5b4c40">${escapeHtml(expires)}</p>
<p style="margin:0 0 20px;color:#5b4c40">${escapeHtml(c.ignore)}</p>
</td></tr>
<tr><td dir="${dir}" style="padding:14px 28px 24px;border-top:1px solid #efe5d8;font-size:12px;color:#7a6a5c">RiadPass · ${escapeHtml(c.noReply)}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
