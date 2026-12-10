"use client";

import { renderSVG } from "uqr";
import { useMemo } from "react";

/** A QR code as inline SVG. `uqr` builds it locally; nothing is fetched. */
export function Qr({ value, label, className }: { value: string; label: string; className?: string }) {
  const svg = useMemo(() => renderSVG(value, { border: 1, ecc: "M", pixelSize: 1 }), [value]);
  return (
    <div
      role="img"
      aria-label={label}
      className={className}
      // The SVG string is produced by the QR library from the URL we pass it.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
