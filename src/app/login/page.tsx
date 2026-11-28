import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { getSession } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await getSession()) redirect("/app");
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
        <LoginForm />
      </div>
    </div>
  );
}
