"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { codeFromUrl, parseCode } from "@/lib/code";
import type { Hex } from "@/lib/types";

export interface ScanResult {
  orderId: number;
  code: Hex;
}

type Detector = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts: { formats: string[] }) => Detector;

type Camera = "idle" | "starting" | "on" | "denied" | "unavailable";

const input =
  "h-11 w-full rounded-md border border-border bg-background px-3 text-base outline-none focus-visible:border-foreground";

/**
 * Reads a buyer's delivery QR. Uses the built-in BarcodeDetector where it exists (Chrome on Android), a jsQR
 * canvas loop elsewhere (iPhone, Windows), and always offers the typed order # + 16-character code.
 */
export function Scanner({ onResult, orderId: knownOrder }: { onResult: (r: ScanResult) => void; orderId?: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [camera, setCamera] = useState<Camera>("idle");
  const [note, setNote] = useState<string | null>(null);
  const [typedOrder, setTypedOrder] = useState(knownOrder ? String(knownOrder) : "");
  const [typedCode, setTypedCode] = useState("");
  const [typedError, setTypedError] = useState<string | null>(null);
  const done = useRef(onResult);
  useEffect(() => {
    done.current = onResult;
  }, [onResult]);

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => stop, []);

  // The read loop runs while the camera is on.
  useEffect(() => {
    if (camera !== "on" || !video.current) return;
    const el = video.current;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const Ctor = (globalThis as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    const detector = Ctor ? new Ctor({ formats: ["qr_code"] }) : null;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let jsQR: typeof import("jsqr").default | null = null;
    if (!detector) void import("jsqr").then((m) => (jsQR = m.default));

    const handle = (raw: string) => {
      const { orderId, code } = codeFromUrl(raw);
      const plain = code ?? parseCode(raw);
      const id = orderId ?? knownOrder ?? null;
      if (plain && id) {
        cancelled = true;
        stop();
        setCamera("idle");
        done.current({ orderId: id, code: plain });
        return true;
      }
      if (plain) setNote("Code read. Type the order number below to finish.");
      else setNote("That QR isn't a Fides delivery code.");
      return false;
    };

    const tick = async () => {
      if (cancelled) return;
      try {
        if (el.readyState >= 2) {
          let raw: string | null = null;
          if (detector) raw = (await detector.detect(el))[0]?.rawValue ?? null;
          else if (jsQR && ctx) {
            const w = el.videoWidth;
            const h = el.videoHeight;
            // ponytail: full-frame decode every 250 ms; crop to the viewfinder if older phones struggle
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(el, 0, 0, w, h);
            raw = jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data ?? null;
          }
          if (raw && handle(raw)) return;
        }
      } catch {
        // a dropped frame: try the next one
      }
      timer = setTimeout(tick, 250);
    };
    void tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [camera, knownOrder]);

  const startCamera = async () => {
    setNote(null);
    if (!navigator.mediaDevices?.getUserMedia) return setCamera("unavailable");
    setCamera("starting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
      }
      setCamera("on");
    } catch (error) {
      setCamera((error as { name?: string }).name === "NotAllowedError" ? "denied" : "unavailable");
    }
  };

  const submitTyped = (event: React.FormEvent) => {
    event.preventDefault();
    const id = Number(typedOrder.replace(/^#/, ""));
    const code = parseCode(typedCode);
    if (!Number.isInteger(id) || id <= 0) return setTypedError("Enter the order number, like 12.");
    if (!code) return setTypedError("The delivery code has 16 letters and numbers, like K7QM-3XRP-W2HD-9FBN.");
    setTypedError(null);
    onResult({ orderId: id, code });
  };

  return (
    <div className="grid gap-5">
      <div className="relative grid aspect-square w-full max-w-[420px] place-items-center overflow-hidden rounded-2xl bg-foreground text-background sm:aspect-[4/3]">
        <video
          ref={video}
          muted
          playsInline
          aria-label="Camera viewfinder"
          className={camera === "on" ? "absolute inset-0 size-full object-cover" : "hidden"}
        />
        {camera === "on" ? (
          <span aria-hidden="true" className="relative size-[62%] rounded-2xl border-2 border-yellow" />
        ) : (
          <div className="grid max-w-[30ch] justify-items-center gap-3 p-6 text-center">
            {camera === "denied" || camera === "unavailable" ? (
              <CameraOff aria-hidden="true" strokeWidth={1.5} className="size-7 opacity-70" />
            ) : (
              <Camera aria-hidden="true" strokeWidth={1.5} className="size-7 opacity-70" />
            )}
            <p className="text-sm opacity-80">
              {camera === "denied"
                ? "Camera access was blocked. Allow it in your browser settings, or type the code below."
                : camera === "unavailable"
                  ? "No camera here. Type the code below instead."
                  : "Point the camera at the buyer's delivery QR."}
            </p>
            {camera !== "unavailable" && (
              <Button
                type="button"
                variant="yellow"
                className="h-11"
                onClick={() => void startCamera()}
                disabled={camera === "starting"}
              >
                {camera === "starting" ? "Starting camera…" : "Start camera"}
              </Button>
            )}
          </div>
        )}
      </div>
      <p aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
        {note}
      </p>

      <form onSubmit={submitTyped} className="grid max-w-[420px] gap-3" noValidate>
        <p className="text-sm text-muted-foreground">No camera? Type what the buyer&apos;s screen shows.</p>
        <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
          <label className="grid gap-1 text-sm">
            Order #
            <input
              inputMode="numeric"
              value={typedOrder}
              onChange={(e) => setTypedOrder(e.target.value)}
              className={input}
              placeholder="12"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Delivery code
            <input
              value={typedCode}
              onChange={(e) => setTypedCode(e.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className={`${input} font-mono uppercase`}
              placeholder="K7QM-3XRP-W2HD-9FBN"
            />
          </label>
        </div>
        {typedError && (
          <p role="alert" className="text-sm text-destructive">
            {typedError}
          </p>
        )}
        <Button type="submit" variant="outline" className="h-11 justify-self-start">
          Check code
        </Button>
      </form>
    </div>
  );
}
