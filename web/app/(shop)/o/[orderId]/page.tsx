import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, SearchX } from "lucide-react";

import { EmptyState } from "@/components/dashboard/ui";
import { OrderPage } from "@/components/fides/order-page";
import { buttonVariants } from "@/components/ui/button";
import { getListingView, getOrderView, getSellerView } from "@/lib/chain/read";
import type { OrderView } from "@/lib/types";
import { cn } from "@/lib/utils";

export async function generateMetadata(props: PageProps<"/o/[orderId]">): Promise<Metadata> {
  return { title: `Order #${(await props.params).orderId}` };
}

export default async function Order(props: PageProps<"/o/[orderId]">) {
  await connection(); // live chain reads: render per request
  const raw = (await props.params).orderId;
  const id = Number(raw);
  const missing = (
    <EmptyState
      icon={SearchX}
      title={`No order #${raw}`}
      body="Check the order number, or find it under My orders."
      className="mt-10"
      action={
        <Link href="/orders" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
          My orders
        </Link>
      }
    />
  );
  if (!Number.isInteger(id) || id <= 0) return missing;

  let data: { order: OrderView; whatsapp: string | null; media: string | null } | null | "error" = null;
  try {
    const order = await getOrderView(id);
    if (order) {
      const [seller, listing] = await Promise.all([getSellerView(order.seller), getListingView(order.listingId)]);
      data = { order, whatsapp: seller.profile.whatsapp ?? null, media: listing?.media ?? null };
    }
  } catch (error) {
    console.error("[order]", error instanceof Error ? error.message : error);
    data = "error";
  }
  if (!data) return missing;
  if (data === "error")
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Couldn't read this order from QIE"
        body="The network didn't answer. Refresh the page in a moment."
        className="mt-10"
      />
    );
  return <OrderPage initial={data.order} whatsapp={data.whatsapp} media={data.media} />;
}
