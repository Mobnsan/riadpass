"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { useUiLang } from "@/components/ui-lang-provider";

const ITEMS: { href: string; label: string; short: string; icon: IconName; badge?: boolean }[] = [
  { href: "/app", label: "Today", short: "Today", icon: "home" },
  { href: "/app/forms", label: "Guest forms", short: "Forms", icon: "forms", badge: true },
  { href: "/app/stdn", label: "STDN declaration", short: "STDN", icon: "upload" },
  { href: "/app/share", label: "Share check-in", short: "Share", icon: "qr" },
];

const MANAGE: { href: string; label: string; icon: IconName; managersOnly: boolean }[] = [
  { href: "/app/properties", label: "Properties", icon: "building", managersOnly: false },
  { href: "/app/team", label: "Team", icon: "team", managersOnly: true },
  { href: "/app/plan", label: "Plan", icon: "card", managersOnly: true },
  { href: "/app/account", label: "Your account", icon: "user", managersOnly: false },
];

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname.startsWith(href);
}

export function NavLinks({ toReview, manager, multiProperty }: { toReview: number; manager: boolean; multiProperty: boolean }) {
  const pathname = usePathname();
  const { t } = useUiLang();
  const manage = MANAGE.filter((item) => (item.managersOnly ? manager : item.href !== "/app/properties" || manager || multiProperty));
  return (
    <nav className="flex flex-col gap-[3px]" aria-label="Main">
      {ITEMS.map((item) => (
        <Link key={item.href} href={item.href} className="nav" aria-current={isActive(pathname, item.href) ? "page" : undefined}>
          <Icon name={item.icon} />
          {t(item.label)}
          {item.badge && toReview > 0 && <span className="n">{toReview}</span>}
        </Link>
      ))}
      <div className="side-label">{manager ? t("Manage") : t("You")}</div>
      {manage.map((item) => (
        <Link key={item.href} href={item.href} className="nav" aria-current={pathname.startsWith(item.href) ? "page" : undefined}>
          <Icon name={item.icon} />
          {t(item.label)}
        </Link>
      ))}
    </nav>
  );
}

export function TabBar({ toReview }: { toReview: number }) {
  const pathname = usePathname();
  const { t } = useUiLang();
  return (
    <nav className="tabbar no-print" aria-label="Main">
      {ITEMS.map((item) => (
        <Link key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined}>
          <Icon name={item.icon} />
          {t(item.short)}
          {item.badge && toReview > 0 && <span className="n">{toReview}</span>}
        </Link>
      ))}
      <Link href="/app/account" aria-current={MANAGE.some((m) => pathname.startsWith(m.href)) || pathname.startsWith("/app/password") ? "page" : undefined}>
        <Icon name="more" />
        {t("More")}
      </Link>
    </nav>
  );
}
