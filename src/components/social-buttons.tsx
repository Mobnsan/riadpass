"use client";

import Link from "next/link";
import { FacebookMark, GoogleMark } from "@/components/icons";

export function SocialButtons({ google, facebook, mode, rememberRef }: { google: boolean; facebook: boolean; mode: "login" | "signup"; rememberRef?: React.RefObject<HTMLInputElement | null> }) {
  if (!google && !facebook) return null;
  const href = (provider: string) => {
    const params = new URLSearchParams();
    if (mode === "signup") params.set("mode", "signup");
    if (rememberRef?.current?.checked === false) params.set("remember", "0");
    const q = params.toString();
    return `/auth/${provider}${q ? `?${q}` : ""}`;
  };
  return (
    <div className="flex flex-col gap-2.5">
      {google && (
        <a href={href("google")} className="btn btn-lg btn-block" data-testid={mode === "signup" ? "google-signup" : "google-login"} onClick={(e) => { e.currentTarget.href = href("google"); }}>
          <GoogleMark />
          Continue with Google
        </a>
      )}
      {facebook && (
        <a href={href("facebook")} className="btn btn-lg btn-block" data-testid={mode === "signup" ? "facebook-signup" : "facebook-login"} onClick={(e) => { e.currentTarget.href = href("facebook"); }}>
          <FacebookMark />
          Continue with Facebook
        </a>
      )}
      <p className="text-[12.5px] muted">
        For managers. New here? Continuing creates your account: you confirm you&apos;re 18 or older and accept the <Link href="/terms" target="_blank">terms</Link> and <Link href="/privacy" target="_blank">privacy policy</Link>.
      </p>
    </div>
  );
}
