import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { logoutAction } from "../login/actions";
import { UiLangProvider } from "@/components/ui-lang-provider";
import { StaffLanguageChooser } from "@/components/staff-language";
import { machineUiStrings, translator, uiDir } from "@/lib/ui-lang";
import { WelcomeForm } from "./WelcomeForm";

export const metadata: Metadata = { title: "Set up your account", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ language?: string }> }) {
  const user = await requireUser();
  if (user.orgId) redirect("/app");
  const t = translator(user.uiLang);
  const { language } = await searchParams;
  return (
    <UiLangProvider lang={user.uiLang} strings={machineUiStrings(user.uiLang)}>
    <div className="site min-h-dvh" dir={uiDir(user.uiLang)} lang={user.uiLang}>
      <nav className="mx-auto flex max-w-[980px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-5 sm:px-6">
        <Link href="/" className="no-underline" style={{ color: "var(--ink)" }}><Logo /></Link>
        <div className="order-last w-full sm:order-none sm:ms-auto sm:w-auto">
          <StaffLanguageChooser back="welcome" compact />
        </div>
        <form action={logoutAction} className="ms-auto sm:ms-0"><button className="btn btn-ghost btn-sm">{t("Log out")}</button></form>
      </nav>
      <main className="mx-auto max-w-[980px] px-4 pb-16 sm:px-6">
        {language === "unavailable" && (
          <div className="note n-warn mb-4" role="status">{t("That language couldn't be prepared right now. Try again in a minute.")}</div>
        )}
        <WelcomeForm firstName={user.name.split(" ")[0] ?? ""} />
      </main>
    </div>
    </UiLangProvider>
  );
}
