import type { Metadata } from "next";

import { Bond } from "@/components/dashboard/bond";

export const metadata: Metadata = { title: "Bond" };

export default function BondPage() {
  return <Bond />;
}
