import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import { getPropertySummary } from "@/lib/staff";
import { logoutAction } from "../login/actions";
import { NavLinks, TabBar } from "./Nav";

export const metadata: Metadata = { title: { default: "Reception", template: "%s · RiadPass" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff();
  const property = await getPropertySummary(session);
  const cover = property.coverImage || "/photos/courtyard-pool.jpg";
  const initialsText = session.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app">
      <aside className="side no-print">
        <Logo variant="light" className="side-logo" />
        <div className="side-prop">
          <img src={cover} alt="" />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-white">{property.name}</div>
            <div className="text-xs">{property.city}</div>
          </div>
        </div>
        <NavLinks toReview={property.toReview} />
        <div className="me">
          <Link href="/app/account" className="flex min-w-0 flex-1 items-center gap-[inherit] no-underline" style={{ color: "inherit" }} aria-label="Your account">
            <span className="av">{initialsText}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-white">{session.name}</div>
              <div className="text-xs capitalize">{session.role}</div>
            </div>
          </Link>
          <form action={logoutAction}>
            <button className="round glass" style={{ width: 36, height: 36 }} aria-label="Log out" title="Log out">
              <svg className="ico ico-s" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h4v18h-4M10 17l5-5-5-5M15 12H3" /></svg>
            </button>
          </form>
        </div>
      </aside>
      <header className="mobile-bar no-print">
        <Link href="/app/account" className="flex min-w-0 flex-1 items-center gap-[inherit] no-underline" style={{ color: "inherit" }} aria-label="Your account">
          <img src={cover} alt="" className="h-9 w-9 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold">{property.name}</div>
            <div className="truncate text-xs text-[#BFD3C6]">{session.name}</div>
          </div>
        </Link>
        <form action={logoutAction}>
          <button className="round glass" style={{ width: 38, height: 38 }} aria-label="Log out">
            <svg className="ico ico-s" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h4v18h-4M10 17l5-5-5-5M15 12H3" /></svg>
          </button>
        </form>
      </header>
      <div className="main">{children}</div>
      <TabBar toReview={property.toReview} />
    </div>
  );
}
