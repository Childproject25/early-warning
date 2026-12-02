import { api, body } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { coordsSchema } from "@/lib/server/validate";

/** Last known location, used only to target geofenced alerts. Cleared when sharing is turned off. */
export const POST = api(async (req) => {
  const user = await requireUser();
  if (user.settings?.shareLocation === false) return { ok: true, stored: false };
  const { lat, lng } = coordsSchema.parse(await body(req));
  await q(`update users set last_lat = $2, last_lng = $3, last_located_at = now() where id = $1`, [user.id, lat, lng]);
  return { ok: true, stored: true };
});
