import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter_Tight } from "next/font/google";

import { MotionProvider } from "@/components/motion-provider";

import "./globals.css";

// Ramp uses TWK Lausanne (paid). Inter Tight stands in; swap to next/font/local once a licence is bought.
const sans = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["400", "500"],
});

// Figures, addresses, hashes and countdowns.
const mono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const description =
  "Lend and borrow USDC against tokenized bonds. Collateral is locked on Hedera and repayment runs automatically at maturity.";

export const metadata: Metadata = {
  // Absolute URLs for the link preview image (app/opengraph-image.tsx).
  metadataBase: new URL("https://latera.vercel.app"),
  title: { default: "Latera", template: "%s · Latera" },
  description,
  openGraph: {
    type: "website",
    siteName: "Latera",
    title: "Latera: borrow cash against your bonds",
    description,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "Latera: borrow cash against your bonds", description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full`}>
      <body className="min-h-full">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
