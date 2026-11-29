import { Sk, SkKpis, SkList, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading accounts">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2.5"><Sk w={180} h={28} /><Sk w="min(380px, 80%)" h={12} /></div>
        <SkKpis count={5} />
        <Sk w="100%" h={46} round />
        <SkList rows={6} />
      </div>
    </SkPage>
  );
}
