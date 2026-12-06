import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/icons";
import { requireAdmin } from "@/lib/auth";
import { openSupportRequestCount } from "@/lib/privacy";
import { logoutAction } from "../login/actions";

export const metadata: Metadata = { title: { default: "Platform admin", template: "%s · RiadPass admin" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const openMessages = await openSupportRequestCount();
  return (
    <div className="site min-h-dvh">
      <nav className="mx-auto flex max-w-[1160px] flex-wrap items-center gap-3 px-4 py-5 sm:px-6">
        <Link href="/admin" className="no-underline" style={{ color: "var(--ink)" }}><Logo /></Link>
        <span className="pill s-mute">Platform admin</span>
        <Link href="/admin" className="btn btn-ghost btn-sm">Accounts</Link>
        <Link href="/admin/requests" className="btn btn-ghost btn-sm">Messages{openMessages > 0 ? ` (${openMessages})` : ""}</Link>
        <span className="ms-auto hidden truncate text-[13px] muted sm:inline">{admin.email}</span>
        {admin.orgId && <Link href="/app" className="btn btn-ghost btn-sm">Reception</Link>}
        <form action={logoutAction}><button className="btn btn-ghost btn-sm">Log out</button></form>
      </nav>
      <main className="mx-auto flex max-w-[1160px] flex-col gap-6 px-4 pb-16 sm:px-6">{children}</main>
    </div>
  );
}
