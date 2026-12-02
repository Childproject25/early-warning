import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { publishAlert } from "@/lib/server/reports";
import { PRIORITIES, RADIUS_OPTIONS } from "@/lib/constants";

export const GET = api(async () => {
  await requireUser(["officer", "admin"]);
  const alerts = await q(
    `select a.*, r.code as report_code, u.name as created_by_name,
            (select count(*)::int from sightings s where s.alert_id = a.id) as sightings
       from alerts a left join reports r on r.id = a.report_id left join users u on u.id = a.created_by
      order by (a.status = 'active') desc, a.created_at desc limit 200`,
  );
  return { alerts };
});

/** Officer-initiated alert (not tied to a citizen report), e.g. a general warning. */
const createSchema = z.object({
  type: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2, "اكتب عنوان التنبيه").max(120),
  body: z.string().trim().max(500).optional(),
  priority: z.enum(PRIORITIES as [string, ...string[]]),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  locationLabel: z.string().trim().max(200).optional().nullable(),
  radiusKm: z.number().refine((v) => (RADIUS_OPTIONS as readonly number[]).includes(v), "اختر نطاق التنبيه"),
});

export const POST = api(async (req) => {
  const user = await requireUser(["officer", "admin"]);
  const input = createSchema.parse(await body(req));
  return publishAlert(user, {
    reportId: null,
    type: input.type,
    title: input.title,
    body: input.body ?? null,
    priority: input.priority as never,
    lat: input.lat,
    lng: input.lng,
    locationLabel: input.locationLabel ?? null,
    radiusKm: input.radiusKm,
  });
});

export const PATCH = api(async (req) => {
  const user = await requireUser(["officer", "admin"]);
  const { id } = z.object({ id: z.number().int(), action: z.literal("close") }).parse(await body(req));
  await q(`update alerts set status = 'closed', closed_at = now() where id = $1 and status = 'active'`, [id]);
  await audit(user.id, "alert.close", "alert", id);
  return { ok: true };
});
