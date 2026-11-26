import type { Metadata } from "next";

import { PageHeader } from "@/components/dashboard/page-header";
import { ProfileForm, SetupChecklist } from "@/components/dashboard/setup-checklist";

export const metadata: Metadata = { title: "Setup" };

export default function SetupPage() {
  return (
    <div className="grid max-w-[760px] gap-6">
      <PageHeader title="Set up your shop" description="Seven checks before your first sale. Most take one signature." />
      <SetupChecklist />
      <ProfileForm />
    </div>
  );
}
