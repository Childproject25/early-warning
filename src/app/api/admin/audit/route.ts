import { api } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";

export const GET = api(async () => {
  await requireUser(["admin"]);
  const log = await q(
    `select l.id, l.action, l.entity, l.entity_id, l.details, l.created_at, u.name as actor
       from audit_log l left join users u on u.id = l.actor_id order by l.id desc limit 300`,
  );
  return { log };
});
