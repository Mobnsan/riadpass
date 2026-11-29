"use client";

import { useEffect, useRef } from "react";

const SHOW_AFTER_MS = 500;
const GIVE_UP_MS = 20000;

export function Interactions() {
  const spinner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let poll: number | undefined;

    const stop = () => {
      window.clearInterval(poll);
      poll = undefined;
      spinner.current?.classList.remove("show");
    };

    const start = (target: string) => {
      stop();
      const startedAt = Date.now();
      poll = window.setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const arrived = window.location.pathname + window.location.search === target && !document.querySelector('[aria-busy="true"]');
        if (arrived || elapsed > GIVE_UP_MS) return stop();
        if (elapsed >= SHOW_AFTER_MS) spinner.current?.classList.add("show");
      }, 100);
    };

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.hash) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      start(url.pathname + url.search);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", stop);
    return () => {
      stop();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", stop);
    };
  }, []);

  return (
    <div ref={spinner} className="route-spinner" role="status" aria-live="polite">
      <span />
      <b className="sr-only">Loading</b>
    </div>
  );
}
