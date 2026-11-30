import type { Metadata } from "next";

import { JudgesDesk } from "@/app/judges/desk";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

export const metadata: Metadata = {
  title: "Judges' desk",
  description:
    "Try Fides in 60 seconds: scan a live delivery QR with your phone camera and confirm a real QIE Mainnet order, with no wallet.",
};

/** The page shell is a server component so it can carry metadata; the live desk is the client component. */
export default function JudgesPage() {
  return (
    <>
      <SiteNav />
      <JudgesDesk />
      <SiteFooter />
    </>
  );
}
