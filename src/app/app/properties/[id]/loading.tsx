import { SkCard, SkHeader, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading property settings">
      <SkHeader back />
      <div className="content max-w-[820px]">
        <SkCard lines={5} />
        <SkCard lines={3} />
      </div>
    </SkPage>
  );
}
