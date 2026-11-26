import QRCode from "qrcode";

import { cn } from "@/lib/utils";

/** QR code as one inline SVG path, built synchronously so it renders on the server and the client alike. */
export function QrCode({ text, label, className }: { text: string; label: string; className?: string }) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
  let d = "";
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  return (
    <svg
      viewBox={`0 0 ${size + 4} ${size + 4}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className={cn("block aspect-square w-full rounded-lg bg-white", className)}
    >
      <path d={d} fill="#0c0a08" />
    </svg>
  );
}
