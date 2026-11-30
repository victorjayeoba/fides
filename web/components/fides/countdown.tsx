"use client";

import { useSyncExternalStore } from "react";
import { motion } from "motion/react";

import { countdown, deadlineText } from "@/lib/format";

// One shared 1-second clock for every countdown on the page. The server renders `null`
// (clocks differ between server and browser); the browser takes over after hydration.
let now: number | null = null;
let openedAt: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    now = Math.floor(Date.now() / 1000);
    listeners.forEach((l) => l());
  }, 1_000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function getSnapshot() {
  now ??= Math.floor(Date.now() / 1000);
  openedAt ??= now;
  return now;
}
const getServerSnapshot = () => null;

/** Unix seconds, ticking every second; null during SSR. */
export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** `1d 04:11:08` until `to` (unix seconds). Visual only; screen readers get the deadline date instead. */
export function Countdown({ to, className }: { to: number; className?: string }) {
  const t = useNow();
  return (
    <span className={className ?? "font-mono tabular-nums"}>
      <span aria-hidden="true">
        {t === null
          ? "—"
          : // Keyed by position and digit: only the digits that change remount and fade in.
            [...countdown(to - t)].map((ch, i) => (
              <motion.span key={`${i}${ch}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
                {ch}
              </motion.span>
            ))}
      </span>
      {/* After mount only: the date is in the viewer's zone, which the server (UTC) can't know (React #418). */}
      {t !== null && <span className="sr-only">until {deadlineText(to)}</span>}
    </span>
  );
}

/** `Sat 28 Nov, 14:00` in the viewer's time zone (SSR would use the server's zone, so wait for the browser). */
export function Deadline({ at, className }: { at: number; className?: string }) {
  const t = useNow();
  return <span className={className}>{t === null ? "—" : deadlineText(at)}</span>;
}

/** Illustrations only: counts down from `seconds` after the page opened (SSR shows the starting value). */
export function CountdownIn({ seconds, className }: { seconds: number; className?: string }) {
  const t = useNow();
  const left = t === null || openedAt === null ? seconds : seconds - (t - openedAt);
  return <span className={className ?? "font-mono tabular-nums"}>{countdown(left)}</span>;
}
