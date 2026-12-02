import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { adjustReliability } from "@/lib/server/triage";

export const GET = api(async () => {
  await requireUser(["officer", "admin"]);
  const sightings = await q(
    `select s.*, r.code as report_code, a.title as alert_title
       from sightings s left join reports r on r.id = s.report_id left join alerts a on a.id = s.alert_id
      order by (s.status = 'new') desc, s.created_at desc limit 200`,
  );
  return { sightings: sightings.map(({ reporter_id, ...s }) => ({ ...s, has_reporter: !!reporter_id })) };
});

export const PATCH = api(async (req) => {
  const user = await requireUser(["officer", "admin"]);
  const { id, status } = z.object({ id: z.number().int(), status: z.enum(["verified", "dismissed"]) }).parse(await body(req));
  const [row] = await q<{ reporter_id: number | null }>(`update sightings set status = $2 where id = $1 returning reporter_id`, [id, status]);
  if (row) await adjustReliability(row.reporter_id, status === "verified" ? 5 : -5);
  await audit(user.id, `sighting.${status}`, "sighting", id);
  return { ok: true };
});
