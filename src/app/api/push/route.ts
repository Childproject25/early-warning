import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";

const subSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(300), auth: z.string().min(4).max(100) }),
});

export const POST = api(async (req) => {
  const user = await requireUser();
  const sub = subSchema.parse(await body(req));
  await q(
    `insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, $3, $4)
     on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    [user.id, sub.endpoint, sub.keys.p256dh, sub.keys.auth],
  );
  return { ok: true };
});

export const DELETE = api(async (req) => {
  const user = await requireUser();
  const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await body(req));
  await q(`delete from push_subscriptions where user_id = $1 and endpoint = $2`, [user.id, endpoint]);
  return { ok: true };
});
