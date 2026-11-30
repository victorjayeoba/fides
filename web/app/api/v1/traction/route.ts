// GET /api/v1/traction → Traction (lib/traction.ts): every Fides total for all wallets and for outside wallets only,
// the team wallets left out of "outside", every order, and the QIE Oracle price. Read from the chain, cached 60 s.
import { handle as run } from "@/lib/api/respond";
import { TEAM_WALLETS, getTraction } from "@/lib/traction";
import { CORS } from "../shared";

export { OPTIONS } from "../shared";

export async function GET() {
  return run(
    async () =>
      Response.json(
        { ...(await getTraction()), teamWallets: TEAM_WALLETS },
        { headers: { ...CORS, "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } },
      ),
    CORS,
  );
}
