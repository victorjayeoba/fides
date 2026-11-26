import { cn } from "@/lib/utils";

// Two rounded halves clasping, fingers interlaced: the joined hands on Roman Fides coins.
// 28×28 grid; shared with app/icon.svg, the OG images and the oversized mark in why-qie.
export const MARK_LEFT =
  "M0 0H14V5.75H16.75A2.25 2.25 0 0 1 16.75 10.25H14V11.75H11.25A2.25 2.25 0 0 0 11.25 16.25H14V17.75H16.75A2.25 2.25 0 0 1 16.75 22.25H14V28H0Z";
export const MARK_SEAM =
  "M14 0V5.75H16.75A2.25 2.25 0 0 1 16.75 10.25H14V11.75H11.25A2.25 2.25 0 0 0 11.25 16.25H14V17.75H16.75A2.25 2.25 0 0 1 16.75 22.25H14V28";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-block size-[26px] shrink-0 overflow-hidden rounded-[6px]", className)}>
      <svg viewBox="0 0 28 28" aria-hidden="true" className="block size-full">
        <rect width="28" height="28" className="fill-foreground" />
        <path d={MARK_LEFT} className="fill-green" />
        <path d={MARK_SEAM} fill="none" strokeWidth="1.5" strokeLinejoin="round" className="stroke-background" />
      </svg>
    </span>
  );
}

export function Logo({ size = "md" }: { size?: "sm" | "md" }) {
  const sm = size === "sm";
  return (
    <span
      className={cn(
        "inline-flex items-center font-medium tracking-[-0.03em]",
        sm ? "gap-[7px] text-[15px]" : "gap-[9px] text-[21px]",
      )}
    >
      <LogoMark className={sm ? "size-[18px] rounded-[4px]" : undefined} />
      fides
    </span>
  );
}

/** Plain-colour mark for next/og ImageResponse (no CSS classes there). */
export function OgMark({ px }: { px: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 28 28">
      <clipPath id="r">
        <rect width="28" height="28" rx="6" />
      </clipPath>
      <g clipPath="url(#r)">
        <rect width="28" height="28" fill="#0C0A08" />
        <path d={MARK_LEFT} fill="#0B7A48" />
        <path d={MARK_SEAM} fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
