import type { Metadata } from "next";
import Link from "next/link";
import { Icon, Logo } from "@/components/icons";
import { getBilling, propertyState } from "@/lib/accounts";
import { requireStaff } from "@/lib/auth";
import { formatDay } from "@/lib/dates";
import { propertyLimitLabel } from "@/lib/plans";
import { getPropertySummary } from "@/lib/staff";
import { logoutAction } from "../login/actions";
import { NavLinks, TabBar } from "./Nav";

export const metadata: Metadata = { title: { default: "Reception", template: "%s · RiadPass" }, robots: { index: false } };
export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff({ allowPasswordChange: true });
  const [property, state, billing] = await Promise.all([
    getPropertySummary(session),
    propertyState(session.propertyId),
    session.role === "manager" ? getBilling(session) : Promise.resolve(null),
  ]);
  const cover = property.coverImage || "/photos/courtyard-pool.jpg";
  const manager = session.role === "manager";
  const canSwitch = manager || session.propertyCount > 1;
  const initialsText = session.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const trialDaysLeft = billing?.status === "trial" && billing.trialEndsAt ? Math.ceil((billing.trialEndsAt.getTime() - Date.now()) / DAY) : null;

  const propertyCard = (
    <>
      <img src={cover} alt="" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium text-white">{property.name}</div>
        <div className="truncate text-xs">{canSwitch && session.propertyCount > 1 ? `${session.propertyCount} properties · switch` : property.city}</div>
      </div>
      {canSwitch && <Icon name="swap" className="ico-s flex-none opacity-70" />}
    </>
  );

  return (
    <div className="app">
      <aside className="side no-print">
        <Logo variant="light" className="side-logo" />
        {canSwitch ? (
          <Link href="/app/properties" className="side-prop no-underline" style={{ color: "inherit" }} aria-label={`${property.name}, switch property`}>
            {propertyCard}
          </Link>
        ) : (
          <div className="side-prop">{propertyCard}</div>
        )}
        <NavLinks toReview={property.toReview} manager={manager} multiProperty={session.propertyCount > 1} />
        <div className="me">
          <Link href="/app/account" className="flex min-w-0 flex-1 items-center gap-[inherit] no-underline" style={{ color: "inherit" }} aria-label="Your account">
            <span className="av">{initialsText}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-white">{session.name}</div>
              <div className="truncate text-xs">{manager ? session.orgName : "Receptionist"}</div>
            </div>
          </Link>
          <form action={logoutAction}>
            <button className="round glass" style={{ width: 36, height: 36 }} aria-label="Log out" title="Log out">
              <Icon name="logout" className="ico-s" />
            </button>
          </form>
        </div>
      </aside>
      <header className="mobile-bar no-print">
        <Link
          href={canSwitch ? "/app/properties" : "/app/account"}
          className="flex min-w-0 flex-1 items-center gap-[inherit] no-underline"
          style={{ color: "inherit" }}
          aria-label={canSwitch ? `${property.name}, switch property` : "Your account"}
        >
          <img src={cover} alt="" className="h-9 w-9 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 truncate text-[14px] font-semibold">
              <span className="truncate">{property.name}</span>
              {canSwitch && session.propertyCount > 1 && <Icon name="swap" className="ico-s flex-none opacity-70" />}
            </div>
            <div className="truncate text-xs text-[#BFD3C6]">{session.name}</div>
          </div>
        </Link>
        <form action={logoutAction}>
          <button className="round glass" style={{ width: 38, height: 38 }} aria-label="Log out">
            <Icon name="logout" className="ico-s" />
          </button>
        </form>
      </header>
      <div className="main">
        {state === "locked" && (
          <div className="banner b-warn no-print" role="status" data-testid="locked-banner">
            <Icon name="alert" />
            <span>
              Online check-in is paused for {property.name}: your current plan covers {billing ? propertyLimitLabel(billing.effective).toLowerCase() : "fewer properties"}.
              {manager ? " Guests can still check in at reception on paper." : " Ask your manager to update the plan."}
            </span>
            {manager && <Link href="/app/plan" className="btn btn-sm">See plans</Link>}
          </div>
        )}
        {manager && billing?.status === "trial_over" && state !== "locked" && (
          <div className="banner b-warn no-print" role="status">
            <Icon name="clock" />
            <span>Your {billing.plan.name} trial has ended. You are on the Free plan until it is activated.</span>
            <Link href="/app/plan" className="btn btn-sm">Activate</Link>
          </div>
        )}
        {manager && trialDaysLeft !== null && trialDaysLeft <= 5 && (
          <div className="banner b-info no-print" role="status">
            <Icon name="clock" />
            <span>
              {billing?.plan.name} trial: {trialDaysLeft <= 1 ? "last day" : `${trialDaysLeft} days left`} (until {formatDay(billing!.trialEndsAt!, "en-GB", { day: "numeric", month: "short" })}).
            </span>
            <Link href="/app/plan" className="btn btn-sm">Keep {billing?.plan.name}</Link>
          </div>
        )}
        {children}
      </div>
      <TabBar toReview={property.toReview} />
    </div>
  );
}
