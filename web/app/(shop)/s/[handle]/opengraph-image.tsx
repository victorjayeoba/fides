import { ImageResponse } from "next/og";

import { OgMark } from "@/components/site/logo";
import { qusdc, sellerLabel } from "@/lib/format";

import { loadSeller } from "./load";

// What shows when a seller pastes their link in WhatsApp: name, bond, delivered and claims.
export const alt = "A seller's bond and delivery record on Fides";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function SellerImage({ params }: { params: Promise<{ handle: string }> }) {
  const page = await loadSeller((await params).handle);
  const ok = page.kind === "ok" ? page.seller : null;
  const name = ok ? sellerLabel(ok.name, ok.address) : page.handle;
  const bonded = ok && BigInt(ok.bond6) > 0n;

  const stats = ok
    ? [
        { label: "delivered", value: String(ok.delivered) },
        { label: ok.claimed === 1 ? "claim" : "claims", value: String(ok.claimed) },
      ]
    : [];

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 80px",
        background: "#ffffff",
        color: "#0c0a08",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <OgMark px={56} />
          <div style={{ fontSize: 42, letterSpacing: "-0.03em" }}>fides</div>
        </div>
        {bonded && (
          <div
            style={{
              display: "flex",
              padding: "12px 24px",
              borderRadius: 999,
              background: "#e3f3ea",
              color: "#0b7a48",
              fontSize: 26,
            }}
          >
            Bonded on QIE
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ fontSize: name.length > 18 ? 64 : 84, letterSpacing: "-0.02em", lineHeight: 1.02 }}>{name}</div>
        {ok ? (
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <div style={{ fontSize: 96, letterSpacing: "-0.03em", fontFamily: "monospace" }}>{qusdc(ok.bond6)}</div>
            <div style={{ fontSize: 36, color: "#6b6a66" }}>QUSDC bonded</div>
          </div>
        ) : (
          <div style={{ fontSize: 40, color: "#6b6a66" }}>Seller bonds that pay buyers back.</div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 48, fontSize: 34 }}>
        {stats.map((s) => (
          <div key={s.label} style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
            <div style={{ fontFamily: "monospace", fontSize: 48 }}>{s.value}</div>
            <div style={{ color: "#6b6a66" }}>{s.label}</div>
          </div>
        ))}
        <div style={{ display: "flex", marginLeft: "auto", color: "#6b6a66", fontSize: 26 }}>
          Not delivered on time? The bond pays the buyer back.
        </div>
      </div>
    </div>,
    size,
  );
}
