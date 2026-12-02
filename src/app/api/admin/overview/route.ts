import { api } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";

export const GET = api(async () => {
  await requireUser(["officer", "admin"]);
  const [counts, daily, types] = await Promise.all([
    one(
      `select
         (select count(*)::int from reports where status = 'review') as review,
         (select count(*)::int from reports where status = 'processing') as processing,
         (select count(*)::int from reports where status = 'completed') as completed,
         (select count(*)::int from reports where status = 'rejected') as rejected,
         (select count(*)::int from reports where created_at > now() - interval '24 hours') as last24h,
         (select count(*)::int from alerts where status = 'active') as active_alerts,
         (select coalesce(sum(recipients), 0)::int from alerts where created_at > now() - interval '7 days') as recipients7d,
         (select count(*)::int from sightings where status = 'new') as new_sightings,
         (select count(*)::int from documents where status = 'pending') as pending_documents,
         (select count(*)::int from calls where status = 'ringing' and created_at > now() - interval '2 minutes') as ringing_calls,
         (select count(*)::int from users) as users,
         (select count(*)::int from users where last_lat is not null) as located_users`,
    ),
    q(
      `select to_char(d, 'YYYY-MM-DD') as day, coalesce(c.n, 0)::int as n
         from generate_series(current_date - 6, current_date, interval '1 day') d
         left join (select created_at::date as day, count(*) as n from reports group by 1) c on c.day = d::date
        order by d`,
    ),
    q(`select type, count(*)::int as n from reports where kind = 'standard' group by type order by n desc`),
  ]);
  return { counts, daily, types };
});
