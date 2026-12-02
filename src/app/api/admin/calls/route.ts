import { api } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";

export const GET = api(async () => {
  await requireUser(["officer", "admin"]);
  await q(`update calls set status = 'missed', ended_at = now() where status = 'ringing' and created_at < now() - interval '2 minutes'`);
  const calls = await q(
    `select c.id, c.mode, c.status, c.created_at, c.answered_at, c.ended_at, c.lat, c.lng, u.name as caller_name, u.phone as caller_phone,
            o.name as officer_name
       from calls c join users u on u.id = c.caller_id left join users o on o.id = c.officer_id
      where c.created_at > now() - interval '24 hours'
      order by case c.status when 'ringing' then 0 when 'active' then 1 else 2 end, c.created_at desc limit 50`,
  );
  return { calls };
});
