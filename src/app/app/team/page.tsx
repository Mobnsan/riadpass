import { Icon } from "@/components/icons";
import { listProperties, listTeam } from "@/lib/accounts";
import { getT } from "@/lib/staff-t";
import { requireManager } from "@/lib/auth";
import { formatDay } from "@/lib/dates";
import { appOrigin } from "@/lib/url";
import { AddMemberForm, MemberControls } from "../manage-forms";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Team") };
}

export default async function TeamPage() {
  const { t, locale } = await getT();
  const session = await requireManager();
  const [team, properties, origin] = await Promise.all([listTeam(session), listProperties(session), appOrigin()]);
  const options = properties.map((p) => ({ id: p.id, name: p.name }));
  const names = new Map(options.map((p) => [p.id, p.name]));
  const loginUrl = `${origin}/login`;

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{session.orgName}</div>
          <h1 className="h1">{t("Team")}</h1>
        </div>
        <span className="pill s-mute">{team.length} {team.length === 1 ? t("person") : t("people")}</span>
      </header>
      <div className="content">
        <div className="split">
          <div className="wide">
            <section className="card flex flex-col gap-1 p-2" aria-label={t("Team members")}>
              {team.map((m) => {
                const self = m.id === session.userId;
                const where = m.role === "manager" ? t("All properties") : m.propertyIds.map((id) => names.get(id)).filter(Boolean).join(", ") || t("No property");
                return (
                  <details key={m.id} className="member" data-testid="member">
                    <summary>
                      <span className="av">{m.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{m.name}{self && <span className="muted"> {t("(you)")}</span>}</span>
                        <span className="block truncate text-[12.5px] muted">{m.email}</span>
                      </span>
                      <span className="hidden min-w-0 flex-col items-end text-end sm:flex">
                        <span className="text-[13px]">{m.role === "manager" ? t("Manager") : t("Receptionist")}</span>
                        <span className="max-w-[220px] truncate text-[12px] muted">{where}</span>
                      </span>
                      {m.mustChangePassword && <span className="pill s-to_review">{t("Not logged in yet")}</span>}
                      {!self && <Icon name="forward" className="ico-s chev flex-none opacity-50" />}
                    </summary>
                    <div className="px-3 pb-4">
                      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] muted sm:hidden">
                        <span>{m.role === "manager" ? t("Manager") : t("Receptionist")}</span><span>{where}</span>
                      </div>
                      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] muted">
                        <span>{t("Added {date}", { date: formatDay(m.createdAt, locale) })}</span>
                        <span>{[m.hasPassword && t("Password"), m.google && "Google"].filter(Boolean).join(" + ") || t("No login set")}</span>
                      </div>
                      {self ? (
                        <p className="text-[13px] muted">{t("This is you. Change your own password from Your account.")}</p>
                      ) : (
                        <MemberControls member={m} properties={options} loginUrl={loginUrl} />
                      )}
                    </div>
                  </details>
                );
              })}
            </section>
          </div>
          <div className="narrow">
            <section className="card flex flex-col gap-4">
              <h2 className="h2">{t("Add someone")}</h2>
              <p className="text-[13px] muted">{t("They get a temporary password to log in, which you can send them on WhatsApp. No email is sent.")}</p>
              <AddMemberForm properties={options} loginUrl={loginUrl} defaultProperty={session.propertyId} />
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
