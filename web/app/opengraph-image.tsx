import { ImageResponse } from "next/og";

import { OgMark } from "@/components/site/logo";

// Link preview card for shares (WhatsApp, X, Telegram…). Next wires og:image / twitter:image from this file.
export const alt = "Fides: sell with money behind your name, on QIE Mainnet";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#ffffff",
        color: "#0c0a08",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <OgMark px={64} />
        <div style={{ fontSize: 48, letterSpacing: "-0.03em" }}>fides</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ fontSize: 84, lineHeight: 1.02, letterSpacing: "-0.02em" }}>Sell with money behind your name.</div>
        <div style={{ fontSize: 34, color: "#6b6a66", lineHeight: 1.3 }}>
          Sellers lock QUSDC behind their .qie name. If an order doesn&apos;t arrive, the buyer is paid back from the
          bond.
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "flex-start", gap: 14, fontSize: 24 }}>
        {["QIE Mainnet", "QUSDC bonds", ".qie names", "Delivery codes"].map((t) => (
          <div
            key={t}
            style={{
              display: "flex",
              alignItems: "center",
              flexShrink: 0,
              whiteSpace: "nowrap",
              padding: "12px 22px",
              borderRadius: 999,
              background: "#e3f3ea",
              color: "#0b7a48",
            }}
          >
            {t}
          </div>
        ))}
      </div>
    </div>,
    size,
  );
}
