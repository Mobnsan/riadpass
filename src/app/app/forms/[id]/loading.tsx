import { Sk, SkCard, SkHeader, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading guest form">
      <SkHeader back action />
      <div className="content">
        <div className="split">
          <div className="wide">
            <div className="card flex flex-col gap-3" style={{ background: "var(--ink)" }}>
              <Sk w="30%" h={12} className="sk-dark" />
              <Sk w="65%" h={24} className="sk-dark" />
              <div className="mt-3 flex gap-8"><Sk w={90} h={30} className="sk-dark" /><Sk w={60} h={30} className="sk-dark" /></div>
            </div>
            <SkCard lines={5} />
          </div>
          <div className="narrow"><SkCard lines={3} /><SkCard lines={2} /></div>
        </div>
      </div>
    </SkPage>
  );
}
