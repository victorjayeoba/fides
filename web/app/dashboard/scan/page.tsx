import type { Metadata } from "next";

import { Scan } from "@/components/dashboard/scan";

export const metadata: Metadata = { title: "Scan" };

export default async function ScanPage(props: PageProps<"/dashboard/scan">) {
  const order = Number((await props.searchParams).order);
  return <Scan orderId={Number.isInteger(order) && order > 0 ? order : undefined} />;
}
