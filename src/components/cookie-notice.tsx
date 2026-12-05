"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const KEY = "rp_cookie_notice";
const HIDDEN = ["/c/", "/app", "/admin", "/welcome", "/verify-email", "/cookies"];

export function CookieNotice() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen = false;
    try {
      seen = window.localStorage.getItem(KEY) === "1";
    } catch {}
    setOpen(!seen);
  }, []);
  if (!open || HIDDEN.some((p) => pathname.startsWith(p))) return null;
  const close = () => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {}
    setOpen(false);
  };
  return (
    <aside className="cookie-notice no-print" role="region" aria-label="Cookies" data-testid="cookie-notice">
      <p>
        RiadPass uses only the cookies it needs to keep you signed in. No advertising, no tracking. <Link href="/cookies">Cookie policy</Link>
      </p>
      <button type="button" className="btn btn-sm btn-p" onClick={close}>OK</button>
    </aside>
  );
}
