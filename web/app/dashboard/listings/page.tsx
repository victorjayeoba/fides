import type { Metadata } from "next";

import { Listings } from "@/components/dashboard/listings";

export const metadata: Metadata = { title: "Listings" };

export default async function ListingsPage(props: PageProps<"/dashboard/listings">) {
  const openNew = (await props.searchParams).new === "1";
  // The key remounts the page when the top bar's "New listing" link adds ?new=1.
  return <Listings key={String(openNew)} openNew={openNew} />;
}
