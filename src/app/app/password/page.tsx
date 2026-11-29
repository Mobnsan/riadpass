import Link from "next/link";
import { Icon } from "@/components/icons";
import { getT } from "@/lib/staff-t";
import { requireStaff } from "@/lib/auth";
import { PasswordForm } from "../manage-forms";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Password") };
}

export default async function PasswordPage() {
  const session = await requireStaff({ allowPasswordChange: true });
  const { t } = await getT();
  const forced = session.mustChangePassword;
  return (
    <>
      <header className="top">
        {!forced && <Link href="/app/account" className="round" aria-label={t("Back to your account")}><Icon name="back" /></Link>}
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{session.email}</div>
          <h1 className="h1">{forced ? t("Choose your password") : session.hasPassword ? t("Change password") : t("Set a password")}</h1>
        </div>
      </header>
      <div className="content">
        <section className="card flex max-w-[560px] flex-col gap-4">
          {forced && (
            <p className="text-[14px]">
              {t("Welcome, {name}. You logged in with a temporary password. Choose your own to continue: only you will know it.", { name: session.name.split(" ")[0] })}
            </p>
          )}
          {!forced && !session.hasPassword && (
            <p className="text-[14px] muted">{t("You log in with Google. Adding a password gives you a second way in.")}</p>
          )}
          <PasswordForm needsCurrent={session.hasPassword && !forced} forced={forced} />
        </section>
      </div>
    </>
  );
}
