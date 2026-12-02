import { api, intParam, HttpError } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";

/** A reporter's own report with its public timeline. */
export const GET = api(async (req, ctx) => {
  const user = await requireUser();
  const id = await intParam(ctx);
  const report = await one(
    `select id, code, kind, type, description, radius_km, lat, lng, location_label, anonymous, status, priority,
            confirmations, created_at, updated_at
       from reports where id = $1 and reporter_id = $2`,
    [id, user.id],
  );
  if (!report) throw new HttpError(404, "البلاغ غير موجود");
  const [events, files, alerts] = await Promise.all([
    q(`select status, note, created_at from report_events where report_id = $1 and public order by created_at asc`, [id]),
    q(`select f.id, f.name, f.mime from report_files rf join files f on f.id = rf.file_id where rf.report_id = $1`, [id]),
    q(`select id, status, radius_km, recipients, created_at from alerts where report_id = $1 order by created_at desc`, [id]),
  ]);
  return { report, events, files, alerts };
});
