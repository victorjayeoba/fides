import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Dashboard · Fides", template: "%s · Fides" },
};

// Scaffold: Agent B replaces this with the dashboard shell (BUILD-PLAN B3).
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-[1320px] px-4 pt-8 pb-16 sm:px-6">{children}</main>;
}
