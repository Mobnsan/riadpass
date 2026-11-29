"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

const RIPPLE_TARGETS = ".btn, .nav, .tabbar a, .hub-item, .chip-check span, .plan-card, .round, .admin-row, .member summary, a.side-prop";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function addRipple(event: PointerEvent) {
  if (event.button !== 0 || reducedMotion()) return;
  const target = (event.target as Element | null)?.closest<HTMLElement>(RIPPLE_TARGETS);
  if (!target || target.matches(":disabled, [aria-disabled='true']")) return;
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2.2;
  const ripple = document.createElement("span");
  ripple.className = "ripple";
  ripple.style.width = ripple.style.height = `${size}px`;
  ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
  if (getComputedStyle(target).position === "static") target.classList.add("ripple-host");
  const box = document.createElement("span");
  box.className = "ripple-box";
  box.appendChild(ripple);
  target.appendChild(box);
  const clean = () => box.remove();
  ripple.addEventListener("animationend", clean, { once: true });
  window.setTimeout(clean, 900);
}

export function Interactions() {
  const pathname = usePathname();
  const search = useSearchParams();
  const bar = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    document.addEventListener("pointerdown", addRipple, { passive: true });

    const start = () => {
      const el = bar.current;
      if (!el) return;
      window.clearTimeout(timer.current);
      el.classList.remove("done");
      el.classList.add("running");
      timer.current = window.setTimeout(() => el.classList.remove("running"), 15000);
    };

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      start();
    };

    const onSubmit = (event: SubmitEvent) => {
      const form = event.target as HTMLFormElement;
      if (form.method === "get" || form.dataset.noProgress !== undefined) return;
      start();
      window.setTimeout(() => bar.current?.classList.add("done"), 2500);
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("pointerdown", addRipple);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit);
    };
  }, []);

  useEffect(() => {
    const el = bar.current;
    if (!el || !el.classList.contains("running")) return;
    window.clearTimeout(timer.current);
    el.classList.add("done");
    timer.current = window.setTimeout(() => el.classList.remove("running", "done"), 400);
  }, [pathname, search]);

  return <div ref={bar} className="nav-progress" aria-hidden="true" />;
}
