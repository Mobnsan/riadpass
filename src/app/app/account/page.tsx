import Link from "next/link";
import { FacebookMark, GoogleMark, Icon, type IconName } from "@/components/icons";
import { facebookConfig } from "@/lib/facebook";
import { getAccount, otherSignedInDevices, requireStaff } from "@/lib/auth";
import { getT } from "@/lib/staff-t";
import { UI_LANGUAGE_NAMES, UI_LANGUAGES } from "@/lib/ui-lang";
import { googleConfig } from "@/lib/google";
import { logoutAction } from "../../login/actions";
import { RenameOrganizationForm } from "../manage-forms";
import { deleteAccountAction, setLanguageAction, signOutOthersAction, unlinkFacebookAction, unlinkGoogleAction } from "./actions";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Your account") };
}

const MESSAGES: Record<string, { tone: "n-info" | "n-bad"; text: string }> = {
  linked: { tone: "n-info", text: "Google is connected. Next time, use “Continue with Google” on the login page." },
  unlinked: { tone: "n-info", text: "Google is disconnected. Log in with your email and password from now on." },
  taken: { tone: "n-bad", text: "That Google account is already connected to another RiadPass account." },
  cancelled: { tone: "n-bad", text: "Google sign-in was cancelled. Nothing was changed." },
  expired: { tone: "n-bad", text: "That took too long. Try connecting again." },
  failed: { tone: "n-bad", text: "Google didn't confirm your account. Try again." },
  unavailable: { tone: "n-bad", text: "Google sign-in isn't set up on this site yet." },
  managers_only: { tone: "n-bad", text: "Google sign-in is for managers only." },
  unlink_blocked: { tone: "n-bad", text: "Connect Facebook or set a password before disconnecting Google, or you won't be able to log in." },
};

const FACEBOOK_MESSAGES: Record<string, { tone: "n-info" | "n-bad"; text: string }> = {
  linked: { tone: "n-info", text: "Facebook is connected. Next time, you can use “Continue with Facebook” on the login page." },
  unlinked: { tone: "n-info", text: "Facebook is disconnected." },
  taken: { tone: "n-bad", text: "That Facebook account is already connected to another RiadPass account." },
  cancelled: { tone: "n-bad", text: "Facebook sign-in was cancelled. Nothing was changed." },
  expired: { tone: "n-bad", text: "That took too long. Try connecting again." },
  failed: { tone: "n-bad", text: "Facebook didn't confirm your account. Try again." },
  unavailable: { tone: "n-bad", text: "Facebook sign-in isn't set up on this site yet." },
  managers_only: { tone: "n-bad", text: "Facebook sign-in is for managers only." },
  unlink_blocked: { tone: "n-bad", text: "Connect Google or set a password before disconnecting Facebook, or you won't be able to log in." },
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ google?: string; facebook?: string; password?: string; language?: string; devices?: string; delete?: string }> }) {
  const session = await requireStaff();
  const { t, lang } = await getT();
  const [account, { google, facebook, password, language, devices, delete: deleteResult }, otherDevices] = await Promise.all([getAccount(session), searchParams, otherSignedInDevices(session.userId)]);
  const message =
    password === "changed"
      ? { tone: "n-info" as const, text: "Your password has been changed." }
      : devices !== undefined
        ? { tone: "n-info" as const, text: devices === "1" ? t("Signed out 1 other device.") : t("Signed out {n} other devices.", { n: Number(devices) || 0 }) }
        : language === "saved"
        ? { tone: "n-info" as const, text: "Language saved." }
        : facebook
          ? FACEBOOK_MESSAGES[facebook]
          : google
          ? MESSAGES[google]
          : undefined;
  const googleReady = googleConfig() !== null;
  const facebookReady = facebookConfig() !== null;

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{t("Signed in as {email}", { email: account.email })}</div>
          <h1 className="h1">{t("Your account")}</h1>
        </div>
      </header>
      <div className="content">
        {message && (
          <div className={`note ${message.tone}`} role="status">
            <Icon name={message.tone === "n-info" ? "check" : "alert"} />
            {t(message.text)}
          </div>
        )}
        <nav className="hub" aria-label={t("Settings")}>
          {(
            [
              ...(session.role === "manager" || session.propertyCount > 1
                ? [{ href: "/app/properties", icon: "building", title: "Properties", body: session.role === "manager" ? t("Add, switch and set up properties") : t("Switch property") }]
                : []),
              ...(session.role === "manager"
                ? [
                    { href: "/app/team", icon: "team", title: "Team", body: "Receptionists and managers" },
                    { href: "/app/plan", icon: "card", title: "Plan", body: "Your plan, trial and limits" },
                  ]
                : []),
              { href: "/app/password", icon: "lock", title: account.hasPassword ? t("Change password") : t("Set a password"), body: "How you log in" },
              ...(session.platformAdmin ? [{ href: "/admin", icon: "shield", title: "Platform admin", body: "All RiadPass accounts" }] : []),
            ] as { href: string; icon: IconName; title: string; body: string }[]
          ).map((item) => (
            <Link key={item.href} href={item.href} className="hub-item">
              <span className="hub-ico"><Icon name={item.icon} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{t(item.title)}</span>
                <span className="block truncate text-[12.5px] muted">{t(item.body)}</span>
              </span>
              <Icon name="forward" className="ico-s flex-none opacity-50" />
            </Link>
          ))}
        </nav>
        <div className="split">
          <div className="wide flex flex-col gap-[22px]">
            {session.role === "manager" && (
              <section className="card flex flex-col gap-4">
                <h2 className="h2">{t("Business")}</h2>
                <RenameOrganizationForm name={session.orgName} />
              </section>
            )}
            <section className="card flex flex-col gap-4">
              <h2 className="h2">{t("Profile")}</h2>
              <dl className="grid gap-3 sm:grid-cols-3">
                <div><dt className="text-xs muted">{t("Name")}</dt><dd className="font-medium">{account.name}</dd></div>
                <div className="min-w-0"><dt className="text-xs muted">{t("Email")}</dt><dd className="truncate font-medium">{account.email}</dd></div>
                <div><dt className="text-xs muted">{t("Role")}</dt><dd className="font-medium">{account.role === "manager" ? t("Manager") : t("Receptionist")}</dd></div>
              </dl>
            </section>

            <section className="card flex flex-col gap-4" data-testid="google-card">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full border border-[var(--line)] bg-white"><GoogleMark /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="h2">{t("Google sign-in")}</h2>
                  <p className="text-[13px] muted">
                    {account.role !== "manager"
                      ? t("Available to managers. Receptionists log in with their email and password.")
                      : account.googleLinked
                        ? t("Connected. You can log in with Google instead of your password.")
                        : t("Not connected yet.")}
                  </p>
                </div>
                {account.role === "manager" && account.googleLinked && <span className="pill s-confirmed">{t("Connected")}</span>}
              </div>

              {account.role === "manager" && !account.googleLinked && (
                <>
                  <p className="text-[14px]">
                    {t("Connect the Google account you want to log in with. If it uses {email}, you can also just press “Continue with Google” on the login page and it connects by itself.", { email: account.email })}
                  </p>
                  {googleReady ? (
                    <a href="/auth/google?mode=link" className="btn btn-lg self-start"><GoogleMark />{t("Connect Google")}</a>
                  ) : (
                    <p className="note n-warn"><Icon name="info" />{t("Google sign-in isn't set up on this site yet.")}</p>
                  )}
                </>
              )}

              {account.role === "manager" && account.googleLinked && (
                <form action={unlinkGoogleAction} className="flex flex-col gap-2">
                  <button className="btn self-start" disabled={!account.hasPassword && !account.facebookLinked}>{t("Disconnect Google")}</button>
                  {!account.hasPassword && !account.facebookLinked && <p className="text-[13px] muted">{t("Google is your only way in, so it can't be disconnected.")}</p>}
                </form>
              )}
            </section>

            {account.role === "manager" && (
              <section className="card flex flex-col gap-4" data-testid="facebook-card">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full border border-[var(--line)] bg-white"><FacebookMark /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="h2">{t("Facebook sign-in")}</h2>
                    <p className="text-[13px] muted">{account.facebookLinked ? t("Connected. You can log in with Facebook.") : t("Not connected yet.")}</p>
                  </div>
                  {account.facebookLinked && <span className="pill s-confirmed">{t("Connected")}</span>}
                </div>
                {!account.facebookLinked &&
                  (facebookReady ? (
                    <a href="/auth/facebook?mode=link" className="btn btn-lg self-start"><FacebookMark />{t("Connect Facebook")}</a>
                  ) : (
                    <p className="note n-warn"><Icon name="info" />{t("Facebook sign-in isn't set up on this site yet.")}</p>
                  ))}
                {account.facebookLinked && (
                  <form action={unlinkFacebookAction} className="flex flex-col gap-2">
                    <button className="btn self-start" disabled={!account.hasPassword && !account.googleLinked}>{t("Disconnect Facebook")}</button>
                    {!account.hasPassword && !account.googleLinked && <p className="text-[13px] muted">{t("Facebook is your only way in, so it can't be disconnected.")}</p>}
                  </form>
                )}
              </section>
            )}
          </div>

          <div className="flex flex-col gap-[22px]">
            <section className="card flex flex-col gap-3" data-testid="language-card">
              <h2 className="h2">{t("Language")}</h2>
              <p className="text-[13px] muted">{t("The language of your RiadPass screens. Guests still choose their own.")}</p>
              <div className="flex flex-wrap gap-2">
                {UI_LANGUAGES.map((code) => (
                  <form key={code} action={setLanguageAction}>
                    <input type="hidden" name="lang" value={code} />
                    <button className={`btn btn-sm ${code === lang ? "btn-p" : ""}`} aria-pressed={code === lang} lang={code}>{UI_LANGUAGE_NAMES[code]}</button>
                  </form>
                ))}
              </div>
            </section>
            <section className="card flex flex-col gap-3">
              <h2 className="h2">{t("Sign out")}</h2>
              <p className="text-[13px] muted">{t("On a shared reception computer, sign out at the end of your shift.")}</p>
              <form action={logoutAction}>
                <button className="btn"><Icon name="logout" className="ico-s" />{t("Log out")}</button>
              </form>
              <div className="flex flex-col gap-2 border-t border-[var(--line)] pt-3" data-testid="devices">
                <p className="text-[13px] muted">
                  {otherDevices === 0
                    ? t("You're not signed in anywhere else.")
                    : otherDevices === 1
                      ? t("You're also signed in on 1 other device.")
                      : t("You're also signed in on {n} other devices.", { n: otherDevices })}
                </p>
                {otherDevices > 0 && (
                  <form action={signOutOthersAction}>
                    <button className="btn btn-sm">{t("Sign out everywhere else")}</button>
                  </form>
                )}
              </div>
            </section>
            <section className="card flex flex-col gap-3" id="delete-account" data-testid="delete-account">
              <h2 className="h2">{t("Delete account")}</h2>
              {session.role === "manager" ? (
                <>
                  <p className="text-[13px] muted">{t("This deletes {business} for good: every property, guest form, staff account and log. It can't be undone. Download any STDN files you still need first.", { business: session.orgName })}</p>
                  {deleteResult === "confirm" && <div className="note n-bad" role="alert"><Icon name="alert" />{t("The name didn't match. Nothing was deleted.")}</div>}
                  <form action={deleteAccountAction} className="flex flex-col gap-2">
                    <label className="label" htmlFor="delete-confirm">{t("Type {business} to confirm", { business: session.orgName })}</label>
                    <input id="delete-confirm" name="confirm" className="input" autoComplete="off" required />
                    <button className="btn btn-bad self-start"><Icon name="trash" className="ico-s" />{t("Delete the business account")}</button>
                  </form>
                </>
              ) : (
                <p className="text-[13px] muted">
                  {t("Your manager can remove your account. You can also ask us to delete your data.")}{" "}
                  <Link href="/contact?topic=deletion">{t("Contact RiadPass")}</Link>
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
