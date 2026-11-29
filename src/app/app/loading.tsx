import { SkCard, SkHeader, SkKpis, SkList, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage>
      <SkHeader action />
      <div className="content">
        <SkKpis />
        <div className="split">
          <div className="wide"><SkList rows={4} /></div>
          <div className="narrow"><SkCard lines={4} /></div>
        </div>
      </div>
    </SkPage>
  );
}
