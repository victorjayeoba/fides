// GET /api/names?name=tunde.qie | ?address=0x… → { name, address, store } through QIE's MCP name service.
// Unknown → the other fields are null. Reverse names are verified by resolving them back to the address.
// store = the QIE ID record store contract holding the name (null on the local chain).
import { getAddress } from "ethers";
import { apiError, handle, isAddress } from "@/lib/api/respond";
import { lookupName, normalizeName, resolveRecord } from "@/lib/names";

export async function GET(req: Request) {
  return handle(async () => {
    const q = new URL(req.url).searchParams;
    const nameParam = q.get("name");
    const addressParam = q.get("address");
    try {
      if (nameParam !== null) {
        const name = normalizeName(nameParam);
        if (!name) return apiError(400, "bad_name", "A .qie name uses letters, digits and hyphens, like tunde.qie.");
        const rec = await resolveRecord(name);
        return Response.json({ name, address: rec?.address ?? null, store: rec?.store ?? null });
      }
      if (addressParam !== null) {
        if (!isAddress(addressParam)) return apiError(400, "bad_address", "That isn't a wallet address.");
        const name = await lookupName(addressParam);
        const store = name ? ((await resolveRecord(name))?.store ?? null) : null;
        return Response.json({ name, address: getAddress(addressParam), store });
      }
    } catch {
      return apiError(503, "names_unavailable", "The .qie name service is down. Try again in a minute.");
    }
    return apiError(400, "bad_request", "Pass ?name=tunde.qie or ?address=0x….");
  });
}
