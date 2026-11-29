import Link from "next/link";
import { Icon } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import { PasswordForm } from "../manage-forms";

export const metadata = { title: "Password" };

export default async function PasswordPage() {
  const session = await requireStaff({ allowPasswordChange: true });
  const forced = session.mustChangePassword;
  return (
    <>
      <header className="top">
        {!forced && <Link href="/app/account" className="round" aria-label="Back to your account"><Icon name="back" /></Link>}
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{session.email}</div>
          <h1 className="h1">{forced ? "Choose your password" : session.hasPassword ? "Change password" : "Set a password"}</h1>
        </div>
      </header>
      <div className="content">
        <section className="card flex max-w-[560px] flex-col gap-4">
          {forced && (
            <p className="text-[14px]">
              Welcome, {session.name.split(" ")[0]}. You logged in with a temporary password. Choose your own to continue: only you will know it.
            </p>
          )}
          {!forced && !session.hasPassword && (
            <p className="text-[14px] muted">You log in with Google. Adding a password gives you a second way in.</p>
          )}
          <PasswordForm needsCurrent={session.hasPassword && !forced} forced={forced} />
        </section>
      </div>
    </>
  );
}
