import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter_Tight } from "next/font/google";

import { WalletPicker } from "@/components/dashboard/wallet-picker";
import { MotionProvider } from "@/components/motion-provider";
import { SITE_URL } from "@/lib/format";

import "./globals.css";

const sans = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["400", "500"],
});

// Figures, addresses, hashes, codes and countdowns.
const mono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const title = "Fides: sell with money behind your name";
const description =
  "Sellers lock QUSDC behind their .qie name. If your order doesn't arrive, you're paid back from the bond, automatically. Live on QIE Mainnet.";

export const metadata: Metadata = {
  // Absolute URLs for the link preview images (opengraph-image.tsx files).
  metadataBase: new URL(SITE_URL),
  title: { default: "Fides", template: "%s · Fides" },
  description,
  openGraph: { type: "website", siteName: "Fides", title, description, url: "/" },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full`}>
      <body className="min-h-full">
        <MotionProvider>
          {children}
          <WalletPicker />
        </MotionProvider>
      </body>
    </html>
  );
}
