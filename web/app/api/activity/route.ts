// GET /api/activity → { items: ActivityItem[] }: the latest 20 Fides events, newest first. Cached 30 s in memory.
import { handle } from "@/lib/api/respond";
import { getActivity } from "@/lib/chain/read";
import type { ActivityItem } from "@/lib/types";

const TTL_MS = 30_000;
let cache: { until: number; items: ActivityItem[] } | null = null;

export async function GET() {
  return handle(async () => {
    if (!cache || cache.until < Date.now()) cache = { until: Date.now() + TTL_MS, items: await getActivity(20) };
    return Response.json({ items: cache.items }, { headers: { "Cache-Control": "public, max-age=30" } });
  });
}
