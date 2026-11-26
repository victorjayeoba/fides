import { cn } from "@/lib/utils";

/** Rounded square cut on the diagonal: the two legs of a repo, cash one way and bonds the other. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-block size-[26px] shrink-0 overflow-hidden rounded-[6px]", className)}>
      <svg viewBox="0 0 28 28" aria-hidden="true" className="block size-full">
        <rect width="28" height="28" className="fill-green" />
        <path d="M28 0V28H0Z" className="fill-foreground" />
        <path d="M-2 30L30-2" strokeWidth="2.4" className="stroke-background" />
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
      latera
    </span>
  );
}
