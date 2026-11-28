"use client";

import { Icon } from "@/components/icons";

export function PrintButton() {
  return (
    <button type="button" className="btn btn-p" onClick={() => window.print()}>
      <Icon name="print" className="ico-s" />
      Print
    </button>
  );
}
