import { Sk, SkPage } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="guest-shell">
      <main className="guest-phone">
        <SkPage>
          <Sk w="100%" h={300} className="rounded-none" />
          <div className="sheet">
            <div className="g-body gap-4 pt-7">
              <Sk w="70%" h={26} />
              <Sk w="90%" h={13} />
              <Sk w="60%" h={13} />
              <div className="mt-4 flex flex-col gap-3">
                {Array.from({ length: 4 }, (_, i) => <Sk key={i} w="100%" h={56} className="rounded-[18px]" />)}
              </div>
            </div>
          </div>
        </SkPage>
      </main>
    </div>
  );
}
