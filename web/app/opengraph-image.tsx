import { ImageResponse } from "next/og";

// Link preview card for shares (X, Slack, WhatsApp, Telegram…). Next wires og:image / twitter:image from this file.
export const alt = "Latera: borrow cash against your bonds, settled on Hedera";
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
        <svg width="64" height="64" viewBox="0 0 28 28">
          <clipPath id="r">
            <rect width="28" height="28" rx="6" />
          </clipPath>
          <g clipPath="url(#r)">
            <rect width="28" height="28" fill="#0B7A48" />
            <path d="M28 0V28H0Z" fill="#0C0A08" />
            <path d="M-2 30L30-2" stroke="#FFFFFF" strokeWidth="2.4" />
          </g>
        </svg>
        <div style={{ fontSize: 48, letterSpacing: "-0.03em" }}>latera</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ fontSize: 84, lineHeight: 1.02, letterSpacing: "-0.02em" }}>Borrow cash against your bonds.</div>
        <div style={{ fontSize: 34, color: "#6b6a66", lineHeight: 1.3 }}>
          Tokenized-bond repos in USDC. Collateral locked in ATS holds, repayment executed by Hedera at maturity.
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "flex-start", gap: 14, fontSize: 24 }}>
        {["Hedera testnet", "Asset Tokenization Studio", "Circle USDC", "Scheduled settlement"].map((t) => (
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
