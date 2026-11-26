import { cn } from "@/lib/utils";

/** Eyebrow + two-tone title (lead in ink, trail in grey) + optional body (docs/LANDING.md §2.2). */
export function SectionHeading({
  id,
  eyebrow,
  lead,
  trail,
  body,
  align = "left",
  className,
}: {
  id: string;
  eyebrow?: string;
  lead: string;
  trail?: string;
  body?: string;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div className={cn(align === "center" && "text-center", className)}>
      {eyebrow && <p className="mb-4 text-xs tracking-[.08em] text-muted-foreground uppercase">{eyebrow}</p>}
      <h2
        id={id}
        className={cn(
          "max-w-[34ch] text-[clamp(32px,4vw,52px)] leading-[1.05] font-normal tracking-[-0.018em] text-balance",
          align === "center" && "mx-auto",
        )}
      >
        {lead}
        {trail && <span className="block text-muted-foreground">{trail}</span>}
      </h2>
      {body && (
        <p className={cn("mt-5 max-w-[52ch] text-lg text-muted-foreground", align === "center" && "mx-auto")}>{body}</p>
      )}
    </div>
  );
}
