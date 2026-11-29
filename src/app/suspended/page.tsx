import { redirect } from "next/navigation";
import { NoticePage } from "@/components/notice-page";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Account suspended", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SuspendedPage() {
  const user = await requireUser();
  if (!user.suspended) redirect("/app");
  return (
    <NoticePage icon="lock" title="This account is suspended">
      <p>{user.orgName} can&apos;t use RiadPass at the moment, and online check-in is paused for its properties. No data has been deleted.</p>
      <p>{user.role === "manager" ? "Contact RiadPass support to restore access." : "Please ask your manager."}</p>
    </NoticePage>
  );
}
