import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { needsEmailVerification, requireUser } from "@/lib/auth";
import { logoutAction } from "../login/actions";
import { UiLangProvider } from "@/components/ui-lang-provider";
import { translator, uiDir, UI_LANGUAGE_NAMES, UI_LANGUAGES } from "@/lib/ui-lang";
import { setLanguageAction } from "../app/account/actions";
import { WelcomeForm } from "./WelcomeForm";

export const metadata: Metadata = { title: "Set up your account", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const user = await requireUser();
  if (await needsEmailVerification(user)) redirect("/verify-email");
  if (user.orgId) redirect("/app");
  const t = translator(user.uiLang);
  return (
    <UiLangProvider lang={user.uiLang}>
    <div className="site min-h-dvh" dir={uiDir(user.uiLang)} lang={user.uiLang}>
      <nav className="mx-auto flex max-w-[980px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-5 sm:px-6">
        <Link href="/" className="no-underline" style={{ color: "var(--ink)" }}><Logo /></Link>
        <div className="order-last flex w-full gap-1 sm:order-none sm:ms-auto sm:w-auto" role="group" aria-label={t("Language")}>
          {UI_LANGUAGES.map((code) => (
            <form key={code} action={setLanguageAction}>
              <input type="hidden" name="lang" value={code} />
              <input type="hidden" name="back" value="welcome" />
              <button className={`btn btn-sm ${code === user.uiLang ? "btn-soft" : "btn-ghost"}`} aria-pressed={code === user.uiLang} lang={code}>{UI_LANGUAGE_NAMES[code]}</button>
            </form>
          ))}
        </div>
        <form action={logoutAction} className="ms-auto sm:ms-0"><button className="btn btn-ghost btn-sm">{t("Log out")}</button></form>
      </nav>
      <main className="mx-auto max-w-[980px] px-4 pb-16 sm:px-6">
        <WelcomeForm firstName={user.name.split(" ")[0] ?? ""} />
      </main>
    </div>
    </UiLangProvider>
  );
}
