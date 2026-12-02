import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";

export const GET = api(async () => {
  const user = await requireUser();
  const [items, unread] = await Promise.all([
    q(`select id, type, title, message, link, read, created_at from notifications where user_id = $1 order by created_at desc limit 60`, [
      user.id,
    ]),
    one<{ n: number }>(`select count(*)::int as n from notifications where user_id = $1 and not read`, [user.id]),
  ]);
  return { notifications: items, unread: unread?.n ?? 0 };
});

const schema = z.object({ action: z.enum(["read-all", "read"]), id: z.number().int().optional() });

export const POST = api(async (req) => {
  const user = await requireUser();
  const input = schema.parse(await body(req));
  if (input.action === "read-all") await q(`update notifications set read = true where user_id = $1 and not read`, [user.id]);
  else if (input.id) await q(`update notifications set read = true where user_id = $1 and id = $2`, [user.id, input.id]);
  return { ok: true };
});
