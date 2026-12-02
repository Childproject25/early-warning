import { api, intParam, HttpError } from "@/lib/server/http";
import { one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";

export const GET = api(async (req, ctx) => {
  await requireUser();
  const id = await intParam(ctx);
  const alert = await one(
    `select a.id, a.report_id, a.type, a.title, a.body, a.priority, a.status, a.lat, a.lng, a.location_label,
            a.radius_km, a.recipients, a.created_at, a.closed_at, r.code as report_code, r.anonymous,
            (select count(*)::int from sightings s where s.alert_id = a.id) as sightings
       from alerts a left join reports r on r.id = a.report_id where a.id = $1`,
    [id],
  );
  if (!alert) throw new HttpError(404, "التنبيه غير موجود");
  return { alert: { ...alert, reporter: alert.anonymous ? "مواطن مجهول" : "مُبلّغ موثّق" } };
});
