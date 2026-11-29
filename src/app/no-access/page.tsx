import { redirect } from "next/navigation";
import { NoticePage } from "@/components/notice-page";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "No property yet", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function NoAccessPage() {
  const user = await requireUser();
  if (!user.orgId) redirect("/welcome");
  if (user.propertyId) redirect("/app");
  return (
    <NoticePage icon="building" title="You don't have a property yet">
      <p>Your account at {user.orgName} isn&apos;t linked to any property. Ask your manager to give you access to the property you work at.</p>
    </NoticePage>
  );
}
