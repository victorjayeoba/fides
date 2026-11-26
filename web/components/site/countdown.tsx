"use client";

import { useSyncExternalStore } from "react";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

/** `29d 23:41:08` */
export function formatCountdown(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 86_400)}d ${pad(Math.floor((s % 86_400) / 3_600))}:${pad(Math.floor((s % 3_600) / 60))}:${pad(s % 60)}`;
}

// One shared 1-second clock for every countdown on the page. The server renders `null`
// (clocks differ between server and browser), the browser takes over after hydration.
let now: number | null = null;
let openedAt: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    now = Date.now();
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
  now ??= Date.now();
  openedAt ??= now;
  return now;
}

const getServerSnapshot = () => null;

/** Times in the sample data are relative to when the page opened. */
function useClock() {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return current === null || openedAt === null ? null : { now: current, openedAt };
}

export function Countdown({ inSeconds }: { inSeconds: number }) {
  const clock = useClock();
  const text = clock ? formatCountdown(inSeconds - (clock.now - clock.openedAt) / 1_000) : "0d 00:00:00";
  return <span className="font-mono tabular-nums">{text}</span>;
}

/** `13 Sep` */
export function DayMonth({ inSeconds }: { inSeconds: number }) {
  const clock = useClock();
  if (!clock) return <span>—</span>;
  const date = new Date(clock.openedAt + inSeconds * 1_000);
  return <span>{`${date.getDate()} ${MONTHS[date.getMonth()]}`}</span>;
}

/** Live countdown to an absolute unix time (dashboard). Renders a placeholder until the browser clock is ready. */
export function CountdownTo({ at, className }: { at: number; className?: string }) {
  const clock = useClock();
  const text = clock ? formatCountdown(at - clock.now / 1_000) : "0d 00:00:00";
  return <span className={className ?? "font-mono tabular-nums"}>{text}</span>;
}
