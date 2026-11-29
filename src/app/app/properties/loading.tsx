import { SkCard, SkHeader, SkPage, SkTiles } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading properties">
      <SkHeader action />
      <div className="content">
        <SkTiles count={3} />
        <SkCard lines={2} />
      </div>
    </SkPage>
  );
}
