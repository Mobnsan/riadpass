import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { getPropertySettings, propertyState } from "@/lib/accounts";
import { requireManager } from "@/lib/auth";
import { listPhotos, MAX_PHOTOS } from "@/lib/photos";
import { PropertySettingsForm } from "../../manage-forms";
import { PhotoManager } from "../PhotoManager";
import { getT } from "@/lib/staff-t";
import { setupSteps } from "@/lib/property-setup";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Set up your property") };
}

export default async function PropertySettingsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ added?: string }> }) {
  const session = await requireManager();
  const { t } = await getT();
  const [{ id }, { added }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const settings = await getPropertySettings(session, id);
  if (!settings) notFound();
  const [state, photos] = await Promise.all([propertyState(id), listPhotos(id, session.orgId)]);
  const steps = setupSteps({ ...settings, photoCount: photos.length, hasCover: photos.some((p) => p.isCover) });
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <>
      <header className="top">
        <Link href="/app/properties" className="round" aria-label={t("Back to properties")}><Icon name="back" /></Link>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{t("Set up your property")}</div>
          <h1 className="h1 truncate">{settings.name}</h1>
        </div>
      </header>
      <div className="content">
        {added && (
          <div className="note n-info" role="status">
            <Icon name="check" />
            <span>
              {t("{name} is ready, with its own reception QR code. You're now working in this property.", { name: settings.name })}{" "}
              <Link href="/app/share">{t("Open its QR code")}</Link>
            </span>
          </div>
        )}
        {state === "locked" && (
          <div className="note n-warn" role="status">
            <Icon name="alert" />
            <span>{t("Online check-in is paused here because your plan covers fewer properties.")} <Link href="/app/plan">{t("See plans")}</Link></span>
          </div>
        )}
        <section className="card flex max-w-[820px] flex-col gap-3" data-testid="setup-progress" aria-labelledby="setup-title">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="h2 flex-1" id="setup-title">{doneCount === steps.length ? t("Your property is fully set up") : t("Finish setting up {name}", { name: settings.name })}</h2>
            <span className="text-[13px] muted" data-testid="setup-count">{t("{done} of {total} done", { done: doneCount, total: steps.length })}</span>
          </div>
          <div className="setup-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount} aria-label={t("Setup progress")}>
            <span style={{ width: `${Math.round((doneCount / steps.length) * 100)}%` }} />
          </div>
          <ul className="setup-steps">
            {steps.map((s) => (
              <li key={s.key} className={s.done ? "done" : ""}>
                <a href={`#${s.anchor}`}>
                  <span className="dot">{s.done && <Icon name="check" className="ico-s" />}</span>
                  <span>{t(s.label)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <div className="flex max-w-[820px] flex-col gap-5">
          <PhotoManager propertyId={id} photos={photos} max={MAX_PHOTOS} />
          <PropertySettingsForm values={settings} />
        </div>
      </div>
    </>
  );
}
