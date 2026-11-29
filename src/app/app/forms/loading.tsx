import { Sk, SkHeader, SkList, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading guest forms">
      <SkHeader />
      <div className="content">
        <div className="flex flex-wrap gap-2">
          <Sk w="min(420px, 100%)" h={46} round />
          {[90, 110, 96, 100].map((w, i) => <Sk key={i} w={w} h={36} round />)}
        </div>
        <SkList rows={6} />
      </div>
    </SkPage>
  );
}
