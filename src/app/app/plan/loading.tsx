import { SkCard, SkHeader, SkPage, SkTiles } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading plan">
      <SkHeader />
      <div className="content">
        <SkCard lines={3} />
        <SkTiles count={4} media={false} min={210} />
      </div>
    </SkPage>
  );
}
