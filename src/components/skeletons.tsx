export function Sk({ w = "100%", h = 14, className = "", round = false }: { w?: number | string; h?: number | string; className?: string; round?: boolean }) {
  return <span className={`sk ${round ? "sk-round" : ""} ${className}`} style={{ width: w, height: h }} aria-hidden="true" />;
}

export function SkPage({ children, label = "Loading" }: { children: React.ReactNode; label?: string }) {
  return (
    <div className="sk-wrap" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

export function SkHeader({ back = false, action = false }: { back?: boolean; action?: boolean }) {
  return (
    <header className="top">
      {back && <Sk w={44} h={44} round />}
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <Sk w={120} h={12} />
        <Sk w="min(260px, 70%)" h={26} />
      </div>
      {action && <Sk w={110} h={44} round />}
    </header>
  );
}

export function SkKpis({ count = 4 }: { count?: number }) {
  return (
    <div className="kpis">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="kpi flex flex-col gap-3">
          <Sk w="55%" h={12} />
          <Sk w="40%" h={28} />
        </div>
      ))}
    </div>
  );
}

export function SkRow() {
  return (
    <div className="flex items-center gap-3 p-3">
      <Sk w={40} h={40} round />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Sk w="45%" h={14} />
        <Sk w="70%" h={11} />
      </div>
      <Sk w={78} h={26} round />
    </div>
  );
}

export function SkList({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card flex flex-col gap-1 p-2">
      {Array.from({ length: rows }, (_, i) => <SkRow key={i} />)}
    </div>
  );
}

export function SkCard({ lines = 3, title = true, className = "" }: { lines?: number; title?: boolean; className?: string }) {
  return (
    <div className={`card flex flex-col gap-3 ${className}`}>
      {title && <Sk w="35%" h={18} className="mb-1" />}
      {Array.from({ length: lines }, (_, i) => <Sk key={i} w={`${92 - i * 14}%`} h={12} />)}
    </div>
  );
}

export function SkTiles({ count = 3, media = true, min = 280 }: { count?: number; media?: boolean; min?: number }) {
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))` }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[24px] bg-white">
          {media && <Sk w="100%" h={132} className="rounded-none" />}
          <div className="flex flex-col gap-2.5 p-4">
            <Sk w="60%" h={16} />
            <Sk w="80%" h={11} />
            <div className="mt-2 flex gap-2"><Sk w={96} h={36} round /><Sk w={96} h={36} round /></div>
          </div>
        </div>
      ))}
    </div>
  );
}
