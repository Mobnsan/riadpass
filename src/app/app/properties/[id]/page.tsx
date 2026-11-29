import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { getPropertySettings, propertyState } from "@/lib/accounts";
import { requireManager } from "@/lib/auth";
import { listPhotos, MAX_PHOTOS } from "@/lib/photos";
import { PropertySettingsForm } from "../../manage-forms";
import { PhotoManager } from "../PhotoManager";
import { getT } from "@/lib/staff-t";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Property settings") };
}

export default async function PropertySettingsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ added?: string }> }) {
  const session = await requireManager();
  const { t } = await getT();
  const [{ id }, { added }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const settings = await getPropertySettings(session, id);
  if (!settings) notFound();
  const [state, photos] = await Promise.all([propertyState(id), listPhotos(id, session.orgId)]);

  return (
    <>
      <header className="top">
        <Link href="/app/properties" className="round" aria-label={t("Back to properties")}><Icon name="back" /></Link>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{t("Property settings")}</div>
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
        <div className="flex max-w-[820px] flex-col gap-5">
          <PhotoManager propertyId={id} photos={photos} max={MAX_PHOTOS} />
          <PropertySettingsForm values={settings} />
        </div>
      </div>
    </>
  );
}
