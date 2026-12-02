import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { notifyStaff } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";
import { parseReportCode, codeFor } from "@/lib/server/reports";
import { TARGET_TYPES } from "@/lib/constants";

const schema = z.object({
  reportCode: z.string().trim().max(30).optional().nullable(),
  alertId: z.number().int().positive().optional().nullable(),
  targetType: z.enum(TARGET_TYPES, { message: "اختر نوع الهدف" }),
  description: z.string().trim().min(3, "صف الهدف باختصار").max(500, "الوصف 500 حرف كحد أقصى"),
  lat: z.number({ message: "تعذر تحديد موقعك" }).min(-90).max(90),
  lng: z.number({ message: "تعذر تحديد موقعك" }).min(-180).max(180),
  locationLabel: z.string().trim().max(200).optional().nullable(),
  fileId: z.string().regex(/^[a-f0-9]{24}$/).optional().nullable(),
});

/** "قمت برصد الهدف": a citizen confirms seeing a circulated target. */
export const POST = api(async (req) => {
  const user = await requireUser();
  const input = schema.parse(await body(req));

  let reportId: number | null = null;
  let alertId: number | null = input.alertId ?? null;
  if (alertId) {
    const a = await one<{ report_id: number | null }>(`select report_id from alerts where id = $1`, [alertId]);
    if (!a) alertId = null;
    else reportId = a.report_id;
  }
  const parsed = parseReportCode(input.reportCode);
  if (!reportId && parsed) {
    const r = await one<{ id: number }>(`select id from reports where id = $1 and kind = 'standard'`, [parsed]);
    if (r) reportId = r.id;
  }
  if (reportId && !alertId) {
    const a = await one<{ id: number }>(`select id from alerts where report_id = $1 and status = 'active' order by id desc limit 1`, [reportId]);
    alertId = a?.id ?? null;
  }
  const fileOk = input.fileId ? await one(`select id from files where id = $1 and owner_id = $2`, [input.fileId, user.id]) : null;

  const [row] = await q<{ id: number }>(
    `insert into sightings (report_id, alert_id, target_type, description, lat, lng, location_label, file_id, reporter_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
    [reportId, alertId, input.targetType, input.description, input.lat, input.lng, input.locationLabel ?? null, fileOk ? input.fileId : null, user.id],
  );
  if (reportId) {
    await q(`update reports set confirmations = confirmations + 1, updated_at = now() where id = $1`, [reportId]);
    await q(`insert into report_events (report_id, status, note, actor_id, public) values ($1, 'sighting', $2, $3, false)`, [
      reportId,
      "وصل تأكيد رصد من مواطن",
      user.id,
    ]);
  }
  await notifyStaff({
    type: "urgent",
    title: `تأكيد رصد: ${input.targetType}`,
    message: `${reportId ? codeFor(reportId) + " · " : ""}${input.locationLabel || "موقع محدد على الخريطة"}`,
    link: `/authority?tab=sightings`,
  });
  await audit(user.id, "sighting.create", "sighting", row.id, { reportId, alertId });
  return { id: row.id, linkedReport: reportId ? codeFor(reportId) : null };
});
