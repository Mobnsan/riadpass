import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { currentUser } from "@/lib/auth";
import { googleConfig } from "@/lib/google";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };
export const dynamic = "force-dynamic";

const GOOGLE_ERRORS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled.",
  expired: "That took too long. Try again.",
  failed: "Google didn't confirm your account. Try again.",
  unavailable: "Google sign-in isn't set up on this site yet.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  if (await currentUser()) redirect("/app");
  const { google } = await searchParams;
  return (
    <AuthShell mode="login" eyebrow="Welcome back" title="Good to see you again." intro="Log in to see who is arriving tonight and which forms are waiting for you.">
      <LoginForm googleEnabled={googleConfig() !== null} googleError={google ? GOOGLE_ERRORS[google] : undefined} />
    </AuthShell>
  );
}
