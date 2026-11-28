import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { getSession } from "@/lib/auth";
import { googleConfig } from "@/lib/google";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

const GOOGLE_ERRORS: Record<string, string> = {
  no_account: "This Google account isn't connected to a RiadPass manager. Log in with your email and password, then connect Google from your account page.",
  cancelled: "Google sign-in was cancelled.",
  expired: "That took too long. Try again.",
  failed: "Google didn't confirm your account. Try again.",
  unavailable: "Google sign-in isn't set up on this site yet.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  if (await getSession()) redirect("/app");
  const { google } = await searchParams;
  return (
    <div className="auth">
      <div className="auth-photo">
        <img src="/photos/terrace-night.jpg" alt="Riad roof terrace at dusk facing the Koutoubia minaret" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,.35), rgba(0,0,0,0) 40%, rgba(0,0,0,.7))" }} />
        <Link href="/" className="absolute left-7 top-7 text-white no-underline"><Logo variant="light" /></Link>
        <p className="absolute bottom-8 left-8 right-8 text-[28px] font-semibold leading-tight tracking-[-0.03em]">
          Good morning.
          <br />
          Last night is ready to declare.
        </p>
      </div>
      <div className="auth-main">
        <LoginForm googleEnabled={googleConfig() !== null} googleError={google ? GOOGLE_ERRORS[google] : undefined} />
      </div>
    </div>
  );
}
