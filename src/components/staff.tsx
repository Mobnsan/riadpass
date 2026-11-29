"use client";

import Link from "next/link";
import { countryName } from "@/lib/countries";
import type { GuestStatus } from "@/lib/domain";
import { DOC_LABEL, groupLabel, STATUS_LABEL, stayLabel } from "@/lib/staff-labels";
import type { GuestRow } from "@/lib/staff";
import { avatarTone, initials } from "./icons";
import { useUiLang } from "./ui-lang-provider";

export function StatusPill({ status }: { status: GuestStatus }) {
  const { t } = useUiLang();
  return <span className={`pill s-${status}`}>{t(STATUS_LABEL[status])}</span>;
}

export function GuestAvatar({ guest, size = 40 }: { guest: Pick<GuestRow, "firstNames" | "lastName">; size?: number }) {
  return (
    <span className={`av ${avatarTone(guest.lastName)}`} style={{ width: size, height: size }}>
      {initials(guest.firstNames, guest.lastName)}
    </span>
  );
}

export function GuestCard({ guest, action }: { guest: GuestRow; action?: React.ReactNode }) {
  const { t, lang, locale } = useUiLang();
  const extra = groupLabel(guest, t);
  return (
    <div className="card-tight flex items-center gap-3">
      <GuestAvatar guest={guest} />
      <Link href={`/app/forms/${guest.id}`} className="min-w-0 flex-1 text-inherit no-underline" style={{ color: "inherit" }}>
        <div className="truncate font-medium">
          {guest.firstNames} {guest.lastName}
          {extra && <span className="text-xs muted"> · {extra}</span>}
        </div>
        <div className="truncate text-xs muted">
          {countryName(guest.nationality, lang)} · {t(DOC_LABEL[guest.documentType])} <span className="mono" dir="ltr">{guest.documentNumber}</span>
        </div>
        <div className="text-xs muted">{stayLabel(guest, locale)}{guest.room ? ` · ${t("Room {room}", { room: guest.room })}` : ""}</div>
      </Link>
      {action ?? <StatusPill status={guest.status} />}
    </div>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-10 text-center">
      <span className="text-[15px] font-semibold">{title}</span>
      <span className="max-w-[380px] text-[13px] muted">{body}</span>
      {children}
    </div>
  );
}
