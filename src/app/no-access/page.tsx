import { redirect } from "next/navigation";
import { NoticePage } from "@/components/notice-page";
import { requireUser } from "@/lib/auth";
import { translator } from "@/lib/ui-lang";

export const metadata = { title: "No property yet", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function NoAccessPage() {
  const user = await requireUser();
  const t = translator(user.uiLang);
  if (!user.orgId) redirect("/welcome");
  if (user.propertyId) redirect("/app");
  return (
    <NoticePage icon="building" title={t("You don't have a property yet")} logoutLabel={t("Log out")}>
      <p>{t("Your account at {org} isn't linked to any property. Ask your manager to give you access to the property you work at.", { org: user.orgName ?? "" })}</p>
    </NoticePage>
  );
}
