import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { logoutAction } from "../login/actions";
import { WelcomeForm } from "./WelcomeForm";

export const metadata: Metadata = { title: "Set up your account", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const user = await requireUser();
  if (user.orgId) redirect("/app");
  return (
    <div className="site min-h-dvh">
      <nav className="mx-auto flex max-w-[980px] items-center gap-3 px-4 py-5 sm:px-6">
        <Link href="/" className="no-underline" style={{ color: "var(--ink)" }}><Logo /></Link>
        <span className="ms-auto truncate text-[13px] muted">{user.email}</span>
        <form action={logoutAction}><button className="btn btn-ghost btn-sm">Log out</button></form>
      </nav>
      <main className="mx-auto max-w-[980px] px-4 pb-16 sm:px-6">
        <WelcomeForm firstName={user.name.split(" ")[0] ?? ""} />
      </main>
    </div>
  );
}
