"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { motion } from "motion/react";

import { fragmentCard } from "@/components/site/fragments/styles";
import { cn } from "@/lib/utils";

/** k key · s string · n number/boolean/null · p punctuation · c command/keyword · "" plain. */
export type TokenKind = "k" | "s" | "n" | "p" | "c" | "";
export type CodeLine = readonly (readonly [TokenKind, string])[];

const tokenClass: Record<TokenKind, string> = {
  k: "text-open",
  s: "text-green",
  n: "text-offered",
  p: "text-muted-foreground",
  c: "text-foreground",
  "": "",
};

const codeBlock = "overflow-x-auto px-5 py-4 font-mono text-[13px] leading-[1.7] whitespace-pre";

function Code({ lines }: { lines: readonly CodeLine[] }) {
  return (
    <code>
      {lines.map((line, i) => (
        <span key={i} className="block">
          {line.map(([kind, text], j) => (
            <span key={j} className={tokenClass[kind]}>
              {text}
            </span>
          ))}
        </span>
      ))}
    </code>
  );
}

const plainText = (lines: readonly CodeLine[]) => lines.map((l) => l.map(([, t]) => t).join("")).join("\n");

/** Window-framed code sample: request tabs with copy, then an example response. */
export function CodeWindow({
  tabs,
  status,
  response,
  className,
}: {
  tabs: readonly { label: string; lines: readonly CodeLine[] }[];
  status: string;
  response: readonly CodeLine[];
  className?: string;
}) {
  const id = useId();
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const select = (i: number) => {
    const next = (i + tabs.length) % tabs.length;
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowRight: active + 1,
      ArrowLeft: active - 1,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    select(moves[e.key]);
  };

  const copy = () => {
    navigator.clipboard.writeText(plainText(tabs[active].lines)).then(
      () => setCopied(true),
      () => {}, // clipboard blocked (insecure context / permission): leave the button as is
    );
  };

  return (
    <div className={cn(fragmentCard, "overflow-hidden", className)}>
      <div className="flex h-11 items-center gap-3.5 border-b border-border bg-muted px-3.5">
        <span aria-hidden="true" className="flex shrink-0 gap-1.5">
          {[0, 1, 2].map((i) => (
            <i key={i} className="block size-2.5 rounded-full bg-[#DDDCD7]" />
          ))}
        </span>

        <div role="tablist" aria-label="Request language" className="flex min-w-0 gap-1" onKeyDown={onKeyDown}>
          {tabs.map((tab, i) => (
            <button
              key={tab.label}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${i}`}
              aria-selected={i === active}
              aria-controls={`${id}-panel`}
              tabIndex={i === active ? 0 : -1}
              onClick={() => setActive(i)}
              className={cn(
                "h-7 rounded-md border px-2.5 font-mono text-xs whitespace-nowrap transition-colors",
                i === active
                  ? "border-border bg-card text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={copy}
          aria-label="Copy request"
          className="ml-auto inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
        >
          {copied ? (
            <Check aria-hidden="true" strokeWidth={1.75} className="size-4 text-green" />
          ) : (
            <Copy aria-hidden="true" strokeWidth={1.75} className="size-4" />
          )}
          <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
        </button>
        <span aria-live="polite" className="sr-only">
          {copied ? "Copied" : ""}
        </span>
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`}>
        <motion.pre
          key={active}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          tabIndex={0}
          className={codeBlock}
        >
          <Code lines={tabs[active].lines} />
        </motion.pre>

        <div className="border-t border-border">
          <div className="flex items-center gap-2.5 px-5 pt-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono text-green">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-green" />
              {status}
            </span>
            <span className="text-muted-foreground">Example response</span>
          </div>
          <pre tabIndex={0} aria-label="Response" className={cn(codeBlock, "pt-2")}>
            <Code lines={response} />
          </pre>
        </div>
      </div>
    </div>
  );
}
