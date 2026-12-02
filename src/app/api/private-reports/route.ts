import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { createReport } from "@/lib/server/reports";
import { fileIdsSchema } from "@/lib/server/validate";
import { PRIVATE_TYPES, Priority } from "@/lib/constants";

const schema = z.object({
  type: z.enum(PRIVATE_TYPES, { message: "اختر نوع البلاغ" }),
  description: z.string().trim().min(10, "يرجى كتابة وصف أطول للبلاغ").max(1000, "الوصف 1000 حرف كحد أقصى"),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
  locationLabel: z.string().trim().max(200).optional().nullable(),
  fileIds: fileIdsSchema,
});

const PRIORITY: Record<string, Priority> = {
  "اشتباه وجود إرهابيين": "critical",
  "يوجد ترويج مخدرات في هذه المنطقة": "high",
  "يوجد ظاهرة إجرامية جديدة": "medium",
  "حالات سرقة": "medium",
  "اقتراح خاص في مجال الجريمة": "low",
};

/** Private reports are always confidential: never on the map, reporter hidden from officers. */
export const POST = api(async (req) => {
  const user = await requireUser();
  const input = schema.parse(await body(req));
  return createReport(user, {
    kind: "private",
    type: input.type,
    description: input.description,
    radiusKm: null,
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    locationLabel: input.locationLabel ?? null,
    anonymous: true,
    priority: PRIORITY[input.type] ?? "medium",
    fileIds: input.fileIds,
  });
});
