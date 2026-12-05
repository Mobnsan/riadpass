import Link from "next/link";
import { redirect } from "next/navigation";
import { NoticePage } from "@/components/notice-page";
import { requireUser } from "@/lib/auth";
import { translator } from "@/lib/ui-lang";

export const metadata = { title: "Account suspended", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SuspendedPage() {
  const user = await requireUser();
  const t = translator(user.uiLang);
  if (!user.suspended) redirect("/app");
  return (
    <NoticePage icon="lock" title={t("This account is suspended")} logoutLabel={t("Log out")}>
      <p>{t("{org} can't use RiadPass at the moment, and online check-in is paused for its properties. No data has been deleted.", { org: user.orgName ?? "" })}</p>
      <p>{user.role === "manager" ? t("Contact RiadPass support to restore access.") : t("Please ask your manager.")}</p>
      {user.role === "manager" && <Link href="/contact?topic=billing" className="btn btn-sm">{t("Contact RiadPass")}</Link>}
    </NoticePage>
  );
}
