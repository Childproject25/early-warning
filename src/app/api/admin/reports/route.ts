import { api } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { confidenceScore } from "@/lib/server/triage";

/** Triage queue: reports with cluster size and a confidence score. */
export const GET = api(async (req) => {
  const user = await requireUser(["officer", "admin"]);
  const sp = req.nextUrl.searchParams;
  const status = sp.get("status") || "review";
  const kind = sp.get("kind") || "standard";
  const rows = await q(
    `select r.id, r.code, r.kind, r.type, r.description, r.status, r.priority, r.lat, r.lng, r.location_label,
            r.radius_km, r.anonymous, r.cluster_id, r.confirmations, r.created_at, r.updated_at,
            u.name as reporter_name, u.reliability,
            (select count(*)::int from report_files f where f.report_id = r.id) as media,
            (select count(*)::int from reports c where c.cluster_id = r.cluster_id) as cluster_size
       from reports r left join users u on u.id = r.reporter_id
      where ($1 = 'all' or r.status = $1) and ($2 = 'all' or r.kind = $2)
      order by case r.priority when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end,
               r.created_at desc
      limit 200`,
    [status, kind],
  );
  const reports = rows.map((r) => ({
    ...r,
    reporter_name: r.anonymous && user.role !== "admin" ? null : r.reporter_name,
    confidence: confidenceScore({
      reliability: r.reliability,
      clusterSize: r.cluster_size || 1,
      mediaCount: r.media,
      confirmations: r.confirmations,
      hasLocation: r.lat != null,
    }),
  }));
  return { reports };
});
