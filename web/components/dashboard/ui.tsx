import { ArrowUpRight, type LucideIcon } from "lucide-react";

import { qusdc } from "@/lib/format";
import { cn } from "@/lib/utils";

// Small shared building blocks for Fides pages (Latera's dashboard atoms, Fides data).
// No "use client": server pages import these constants too. Clipboard bits live in address-chip.tsx.

export const mono = "font-mono tabular-nums";
export const panel = "rounded-xl border border-border bg-background";
export const label = "text-[11px] tracking-[.07em] text-muted-foreground uppercase";
/** Text inputs: 44 px tall for thumbs, 16 px text so iOS doesn't zoom. */
export const field =
  "h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 text-base outline-none transition-colors focus-visible:border-foreground aria-invalid:border-destructive";
/** Text links that leave the site. */
export const external = "inline-flex items-center gap-1 underline-offset-2 hover:underline";

/** Amount with a small unit, mono digits: `40.00 QUSDC`. */
export function Amount({
  value6,
  unit = "QUSDC",
  className,
  testId,
}: {
  value6: string | bigint;
  unit?: string;
  className?: string;
  /** Put on the number only, so tests read the figure without the unit. */
  testId?: string;
}) {
  return (
    <span className={cn(mono, className)}>
      <span data-testid={testId}>{qusdc(value6)}</span> <span className="text-[0.8em] text-muted-foreground">{unit}</span>
    </span>
  );
}

/** Link to the QIE explorer, new tab, with the screen-reader note. */
export function ExplorerLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn(external, className)}>
      {children}
      <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-muted motion-reduce:animate-none", className)} />
  );
}

/** Standard loading block for a dashboard page. */
export function PageSkeleton() {
  return (
    <div className="mt-8 grid gap-4" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-48 rounded-xl" />
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  body?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid place-items-center rounded-xl border border-dashed border-border px-6 py-12 text-center",
        className,
      )}
    >
      <div className="max-w-[42ch]">
        <Icon aria-hidden="true" strokeWidth={1.5} className="mx-auto size-6 text-muted-foreground" />
        <p className="mt-3">{title}</p>
        {body && <p className="mt-1 text-sm text-muted-foreground">{body}</p>}
        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  );
}

/** KPI tile: label, big mono figure, small line under it. */
export function Tile({ title, children, sub }: { title: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1 bg-background px-4 py-3.5">
      <span className={label}>{title}</span>
      <span className={cn(mono, "truncate text-xl leading-tight tracking-[-0.02em] md:text-[26px]")}>{children}</span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  );
}

/** Plain-sentence error with an optional retry. */
export function ErrorNote({ children, onRetry }: { children: React.ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-destructive/10 px-4 py-3 text-sm">
      <p className="min-w-0 flex-1 text-destructive">{children}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="h-9 rounded-md border border-border bg-background px-3 text-sm hover:bg-muted"
        >
          Retry
        </button>
      )}
    </div>
  );
}
