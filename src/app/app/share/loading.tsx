import { Sk, SkCard, SkHeader, SkList, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading share options">
      <SkHeader />
      <div className="content">
        <div className="split">
          <div className="wide"><SkCard lines={3} /><SkList rows={3} /></div>
          <div className="narrow">
            <div className="card flex flex-col items-center gap-4">
              <Sk w={180} h={180} />
              <Sk w="70%" h={12} />
              <Sk w="100%" h={44} round />
            </div>
          </div>
        </div>
      </div>
    </SkPage>
  );
}
