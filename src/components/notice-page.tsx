import Link from "next/link";
import { Icon, type IconName, Logo } from "@/components/icons";
import { logoutAction } from "@/app/login/actions";

export function NoticePage({ icon, title, children, logoutLabel = "Log out" }: { icon: IconName; title: string; children: React.ReactNode; logoutLabel?: string }) {
  return (
    <div className="site flex min-h-dvh flex-col">
      <nav className="mx-auto flex w-full max-w-[720px] items-center px-4 py-5 sm:px-6">
        <Link href="/" className="no-underline" style={{ color: "var(--ink)" }}><Logo /></Link>
      </nav>
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col justify-center px-4 pb-24 sm:px-6">
        <div className="card flex flex-col items-start gap-4 p-7">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF1D6] text-[#8A5A00]"><Icon name={icon} className="ico-l" /></span>
          <h1 className="h1">{title}</h1>
          <div className="flex flex-col gap-2 text-[15px] leading-relaxed">{children}</div>
          <form action={logoutAction}><button className="btn">{logoutLabel}</button></form>
        </div>
      </main>
    </div>
  );
}
