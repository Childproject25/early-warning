import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";

const schema = z.object({
  name: z.string().trim().min(3, "الاسم قصير جدًا").max(80).optional(),
  anonymousDefault: z.boolean().optional(),
  settings: z
    .object({
      pushEnabled: z.boolean().optional(),
      sound: z.boolean().optional(),
      vibration: z.boolean().optional(),
      shareLocation: z.boolean().optional(),
      showNearby: z.boolean().optional(),
      alertsEnabled: z.boolean().optional(),
      darkMode: z.boolean().optional(),
      language: z.enum(["ar", "en"]).optional(),
    })
    .optional(),
});

export const PATCH = api(async (req) => {
  const user = await requireUser();
  const input = schema.parse(await body(req));
  await q(
    `update users set
       name = coalesce($2, name),
       anonymous_default = coalesce($3, anonymous_default),
       settings = settings || $4::jsonb,
       last_lat = case when ($4::jsonb ->> 'shareLocation') = 'false' then null else last_lat end,
       last_lng = case when ($4::jsonb ->> 'shareLocation') = 'false' then null else last_lng end
     where id = $1`,
    [user.id, input.name ?? null, input.anonymousDefault ?? null, JSON.stringify(input.settings ?? {})],
  );
  return { ok: true };
});
