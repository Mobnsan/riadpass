"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";

const ITEMS: { href: string; label: string; short: string; icon: IconName; badge?: boolean }[] = [
  { href: "/app", label: "Today", short: "Today", icon: "home" },
  { href: "/app/forms", label: "Guest forms", short: "Forms", icon: "forms", badge: true },
  { href: "/app/share", label: "Share check-in", short: "Share", icon: "qr" },
];

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname.startsWith(href);
}

export function NavLinks({ toReview }: { toReview: number }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-[3px]" aria-label="Main">
      {ITEMS.map((item) => (
        <Link key={item.href} href={item.href} className="nav" aria-current={isActive(pathname, item.href) ? "page" : undefined}>
          <Icon name={item.icon} />
          {item.label}
          {item.badge && toReview > 0 && <span className="n">{toReview}</span>}
        </Link>
      ))}
    </nav>
  );
}

export function TabBar({ toReview }: { toReview: number }) {
  const pathname = usePathname();
  return (
    <nav className="tabbar no-print" aria-label="Main">
      {ITEMS.map((item) => (
        <Link key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined}>
          <Icon name={item.icon} />
          {item.short}
          {item.badge && toReview > 0 && <span className="n">{toReview}</span>}
        </Link>
      ))}
    </nav>
  );
}
