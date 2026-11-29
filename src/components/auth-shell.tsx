import Link from "next/link";
import { Logo } from "@/components/icons";

export function AuthShell({ photo, alt, headline, children }: { photo: string; alt: string; headline: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-photo">
        <img src={photo} alt={alt} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,.35), rgba(0,0,0,0) 40%, rgba(0,0,0,.7))" }} />
        <Link href="/" className="absolute left-7 top-7 text-white no-underline"><Logo variant="light" /></Link>
        <p className="absolute bottom-8 left-8 right-8 text-[28px] font-semibold leading-tight tracking-[-0.03em]">{headline}</p>
      </div>
      <div className="auth-main">{children}</div>
    </div>
  );
}

export function GoogleDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-[12px] muted" aria-hidden="true">
      <span className="h-px flex-1 bg-[var(--line)]" />
      {label}
      <span className="h-px flex-1 bg-[var(--line)]" />
    </div>
  );
}
