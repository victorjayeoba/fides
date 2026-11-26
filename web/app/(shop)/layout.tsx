import { TopBar } from "@/components/dashboard/top-bar";

/** Buyer-facing pages (seller page, checkout, order, my orders): designed at 390 px first. */
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="mx-auto max-w-[1080px] px-4 pt-6 pb-20 sm:px-6 sm:pt-10">{children}</main>
    </div>
  );
}
