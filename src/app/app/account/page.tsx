import Link from "next/link";
import { GoogleMark, Icon, type IconName } from "@/components/icons";
import { getAccount, requireStaff } from "@/lib/auth";
import { googleConfig } from "@/lib/google";
import { logoutAction } from "../../login/actions";
import { RenameOrganizationForm } from "../manage-forms";
import { unlinkGoogleAction } from "./actions";

export const metadata = { title: "Your account" };

const MESSAGES: Record<string, { tone: "n-info" | "n-bad"; text: string }> = {
  linked: { tone: "n-info", text: "Google is connected. Next time, use “Continue with Google” on the login page." },
  unlinked: { tone: "n-info", text: "Google is disconnected. Log in with your email and password from now on." },
  taken: { tone: "n-bad", text: "That Google account is already connected to another RiadPass account." },
  cancelled: { tone: "n-bad", text: "Google sign-in was cancelled. Nothing was changed." },
  expired: { tone: "n-bad", text: "That took too long. Try connecting again." },
  failed: { tone: "n-bad", text: "Google didn't confirm your account. Try again." },
  unavailable: { tone: "n-bad", text: "Google sign-in isn't set up on this site yet." },
  managers_only: { tone: "n-bad", text: "Google sign-in is for managers only." },
  unlink_blocked: { tone: "n-bad", text: "Set a password before disconnecting Google, or you won't be able to log in." },
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ google?: string; password?: string }> }) {
  const session = await requireStaff();
  const [account, { google, password }] = await Promise.all([getAccount(session), searchParams]);
  const message = password === "changed" ? { tone: "n-info" as const, text: "Your password has been changed." } : google ? MESSAGES[google] : undefined;
  const googleReady = googleConfig() !== null;

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">Signed in as {account.email}</div>
          <h1 className="h1">Your account</h1>
        </div>
      </header>
      <div className="content">
        {message && (
          <div className={`note ${message.tone}`} role="status">
            <Icon name={message.tone === "n-info" ? "check" : "alert"} />
            {message.text}
          </div>
        )}
        <nav className="hub" aria-label="Settings">
          {(
            [
              ...(session.role === "manager" || session.propertyCount > 1
                ? [{ href: "/app/properties", icon: "building", title: "Properties", body: session.role === "manager" ? "Add, switch and set up properties" : "Switch property" }]
                : []),
              ...(session.role === "manager"
                ? [
                    { href: "/app/team", icon: "team", title: "Team", body: "Receptionists and managers" },
                    { href: "/app/plan", icon: "card", title: "Plan", body: "Your plan, trial and limits" },
                  ]
                : []),
              { href: "/app/password", icon: "lock", title: account.hasPassword ? "Change password" : "Set a password", body: "How you log in" },
              ...(session.platformAdmin ? [{ href: "/admin", icon: "shield", title: "Platform admin", body: "All RiadPass accounts" }] : []),
            ] as { href: string; icon: IconName; title: string; body: string }[]
          ).map((item) => (
            <Link key={item.href} href={item.href} className="hub-item">
              <span className="hub-ico"><Icon name={item.icon} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.title}</span>
                <span className="block truncate text-[12.5px] muted">{item.body}</span>
              </span>
              <Icon name="forward" className="ico-s flex-none opacity-50" />
            </Link>
          ))}
        </nav>
        <div className="split">
          <div className="wide flex flex-col gap-[22px]">
            {session.role === "manager" && (
              <section className="card flex flex-col gap-4">
                <h2 className="h2">Business</h2>
                <RenameOrganizationForm name={session.orgName} />
              </section>
            )}
            <section className="card flex flex-col gap-4">
              <h2 className="h2">Profile</h2>
              <dl className="grid gap-3 sm:grid-cols-3">
                <div><dt className="text-xs muted">Name</dt><dd className="font-medium">{account.name}</dd></div>
                <div className="min-w-0"><dt className="text-xs muted">Email</dt><dd className="truncate font-medium">{account.email}</dd></div>
                <div><dt className="text-xs muted">Role</dt><dd className="font-medium capitalize">{account.role}</dd></div>
              </dl>
            </section>

            <section className="card flex flex-col gap-4" data-testid="google-card">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full border border-[var(--line)] bg-white"><GoogleMark /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="h2">Google sign-in</h2>
                  <p className="text-[13px] muted">
                    {account.role !== "manager"
                      ? "Available to managers. Receptionists log in with their email and password."
                      : account.googleLinked
                        ? "Connected. You can log in with Google instead of your password."
                        : "Not connected yet."}
                  </p>
                </div>
                {account.role === "manager" && account.googleLinked && <span className="pill s-confirmed">Connected</span>}
              </div>

              {account.role === "manager" && !account.googleLinked && (
                <>
                  <p className="text-[14px]">
                    Connect the Google account you want to log in with. If it uses <strong>{account.email}</strong>, you can also just press “Continue with Google” on
                    the login page and it connects by itself.
                  </p>
                  {googleReady ? (
                    <a href="/auth/google?mode=link" className="btn btn-lg self-start"><GoogleMark />Connect Google</a>
                  ) : (
                    <p className="note n-warn"><Icon name="info" />Google sign-in isn&apos;t set up on this site yet.</p>
                  )}
                </>
              )}

              {account.role === "manager" && account.googleLinked && (
                <form action={unlinkGoogleAction} className="flex flex-col gap-2">
                  <button className="btn self-start" disabled={!account.hasPassword}>Disconnect Google</button>
                  {!account.hasPassword && <p className="text-[13px] muted">You have no password, so Google is your only way in. It can&apos;t be disconnected.</p>}
                </form>
              )}
            </section>
          </div>

          <div className="flex flex-col gap-[22px]">
            <section className="card flex flex-col gap-3">
              <h2 className="h2">Sign out</h2>
              <p className="text-[13px] muted">On a shared reception computer, sign out at the end of your shift.</p>
              <form action={logoutAction}>
                <button className="btn"><Icon name="logout" className="ico-s" />Log out</button>
              </form>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
