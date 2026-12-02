import { api } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { sqlDistance } from "@/lib/geo";

/**
 * Active alerts (and those closed in the last 12 hours) for the map and the alerts list.
 * With ?lat&lng the distance to each alert is returned and alerts covering the user come first.
 */
export const GET = api(async (req) => {
  const user = await requireUser();
  const sp = req.nextUrl.searchParams;
  let lat = Number(sp.get("lat"));
  let lng = Number(sp.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    lat = user.last_lat ?? NaN;
    lng = user.last_lng ?? NaN;
  }
  const hasLoc = Number.isFinite(lat) && Number.isFinite(lng);
  const dist = hasLoc ? sqlDistance("$1::float8", "$2::float8", "a.lat", "a.lng") : "null::float8";
  const rows = await q(
    `select a.id, a.report_id, a.type, a.title, a.body, a.priority, a.status, a.lat, a.lng, a.location_label,
            a.radius_km, a.recipients, a.created_at, a.closed_at, r.code as report_code, r.anonymous,
            ${dist} as distance_km,
            (select count(*)::int from sightings s where s.alert_id = a.id) as sightings
       from alerts a left join reports r on r.id = a.report_id
      where a.status = 'active' or a.closed_at > now() - interval '12 hours'
      order by (a.status = 'active') desc, a.created_at desc
      limit 200`,
    hasLoc ? [lat, lng] : [],
  );
  const showNearby = user.settings?.showNearby !== false;
  const alerts = rows
    .map((a) => ({
      ...a,
      distance_km: a.distance_km == null ? null : Number(a.distance_km),
      in_range: a.distance_km == null ? null : Number(a.distance_km) <= a.radius_km,
      reporter: a.anonymous ? "مواطن مجهول" : "مُبلّغ موثّق",
    }))
    .filter((a) => showNearby || a.in_range !== false);
  return { alerts, location: hasLoc ? { lat, lng } : null };
});
