import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { createReport } from "@/lib/server/reports";
import { fileIdsSchema } from "@/lib/server/validate";
import { REPORT_TYPES, RADIUS_OPTIONS, DEFAULT_PRIORITY } from "@/lib/constants";

const schema = z.object({
  type: z.enum(REPORT_TYPES, { message: "اختر نوع البلاغ" }),
  radiusKm: z.number({ message: "اختر نطاق البلاغ" }).refine((v) => (RADIUS_OPTIONS as readonly number[]).includes(v), "اختر نطاق البلاغ"),
  description: z.string().trim().max(140, "الوصف 140 حرفًا كحد أقصى").optional().default(""),
  lat: z.number({ message: "حدد موقع البلاغ" }).min(-90).max(90),
  lng: z.number({ message: "حدد موقع البلاغ" }).min(-180).max(180),
  locationLabel: z.string().trim().max(200).optional().nullable(),
  anonymous: z.boolean().optional(),
  fileIds: fileIdsSchema,
});

/** My reports (standard and private), newest first. */
export const GET = api(async () => {
  const user = await requireUser();
  const rows = await q(
    `select r.id, r.code, r.kind, r.type, r.status, r.priority, r.location_label, r.created_at, r.updated_at,
            (select count(*)::int from report_files f where f.report_id = r.id) as files
       from reports r where r.reporter_id = $1 order by r.created_at desc limit 100`,
    [user.id],
  );
  return { reports: rows };
});

export const POST = api(async (req) => {
  const user = await requireUser();
  const input = schema.parse(await body(req));
  const result = await createReport(user, {
    kind: "standard",
    type: input.type,
    description: input.description,
    radiusKm: input.radiusKm,
    lat: input.lat,
    lng: input.lng,
    locationLabel: input.locationLabel ?? null,
    anonymous: input.anonymous ?? user.anonymous_default,
    priority: DEFAULT_PRIORITY[input.type] ?? "medium",
    fileIds: input.fileIds,
  });
  return result;
});
