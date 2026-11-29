"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

export function PrintButton() {
  const [preparing, setPreparing] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-p"
      disabled={preparing}
      onClick={async () => {
        setPreparing(true);
        const images = Array.from(document.querySelectorAll<HTMLImageElement>(".poster img"));
        await Promise.all(images.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined))));
        await document.fonts?.ready;
        setPreparing(false);
        window.print();
      }}
    >
      {preparing ? <span className="btn-spin" aria-hidden="true" /> : <Icon name="print" className="ico-s" />}
      {preparing ? "Preparing…" : "Print"}
    </button>
  );
}
