import { Sk, SkCard, SkHeader, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <SkPage label="Loading your account">
      <SkHeader />
      <div className="content">
        <div className="hub">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="hub-item"><Sk w={40} h={40} /><div className="flex flex-1 flex-col gap-2"><Sk w="50%" h={13} /><Sk w="75%" h={10} /></div></div>
          ))}
        </div>
        <SkCard lines={2} />
        <SkCard lines={3} />
      </div>
    </SkPage>
  );
}
