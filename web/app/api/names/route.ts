// GET /api/names?name=tunde.qie | ?address=0x… → { name, address } through QIE's MCP name service.
// Unknown → the other field is null. Reverse names are verified by resolving them back to the address.
import { getAddress } from "ethers";
import { apiError, handle, isAddress } from "@/lib/api/respond";
import { lookupName, normalizeName, resolveName } from "@/lib/names";

export async function GET(req: Request) {
  return handle(async () => {
    const q = new URL(req.url).searchParams;
    const nameParam = q.get("name");
    const addressParam = q.get("address");
    try {
      if (nameParam !== null) {
        const name = normalizeName(nameParam);
        if (!name) return apiError(400, "bad_name", "A .qie name uses letters, digits and hyphens, like tunde.qie.");
        return Response.json({ name, address: await resolveName(name) });
      }
      if (addressParam !== null) {
        if (!isAddress(addressParam)) return apiError(400, "bad_address", "That isn't a wallet address.");
        return Response.json({ name: await lookupName(addressParam), address: getAddress(addressParam) });
      }
    } catch {
      return apiError(503, "names_unavailable", "The .qie name service is down. Try again in a minute.");
    }
    return apiError(400, "bad_request", "Pass ?name=tunde.qie or ?address=0x….");
  });
}
