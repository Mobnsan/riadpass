import { SkCard, SkHeader, SkList, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading team">
      <SkHeader action />
      <div className="content">
        <div className="split">
          <div className="wide"><SkList rows={4} /></div>
          <div className="narrow"><SkCard lines={5} /></div>
        </div>
      </div>
    </SkPage>
  );
}
