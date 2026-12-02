import { q, one } from "./db";
import { HttpError } from "./http";
import { attachFiles } from "./storage";
import { assignCluster } from "./triage";
import { notifyStaff, notifyUsers } from "./notify";
import { audit } from "./audit";
import { sqlDistance } from "../geo";
import { MAX_REPORTS_PER_HOUR, PRIORITY_LABEL, Priority } from "../constants";
import type { SessionUser } from "./auth";

export const codeFor = (id: number) => `EW-${String(id).padStart(6, "0")}`;

/** Parse "EW-000123", "#123" or "123" into a report id. */
export function parseReportCode(input: string | null | undefined): number | null {
  if (!input) return null;
  const digits = String(input).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).match(/\d+/);
  const n = digits ? Number(digits[0]) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function enforceRateLimit(userId: number) {
  const row = await one<{ n: number }>(
    `select count(*)::int as n from reports where reporter_id = $1 and created_at > now() - interval '1 hour'`,
    [userId],
  );
  if ((row?.n ?? 0) >= MAX_REPORTS_PER_HOUR) {
    throw new HttpError(429, "تجاوزت الحد المسموح من البلاغات خلال ساعة. إن كانت حالة طارئة فاتصل بـ 911.");
  }
}

export interface NewReport {
  kind: "standard" | "private";
  type: string;
  description: string;
  radiusKm: number | null;
  lat: number | null;
  lng: number | null;
  locationLabel: string | null;
  anonymous: boolean;
  priority: Priority;
  fileIds: string[];
}

export async function createReport(user: SessionUser, r: NewReport) {
  await enforceRateLimit(user.id);
  const [row] = await q<{ id: number }>(
    `insert into reports (kind, type, description, radius_km, lat, lng, location_label, anonymous, reporter_id, priority)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
    [r.kind, r.type, r.description || null, r.radiusKm, r.lat, r.lng, r.locationLabel, r.anonymous, user.id, r.priority],
  );
  const id = row.id;
  const code = codeFor(id);
  await q(`update reports set code = $2 where id = $1`, [id, code]);
  await attachFiles(id, r.fileIds, user.id);
  await q(`insert into report_events (report_id, status, note, actor_id) values ($1, 'review', $2, $3)`, [
    id,
    "تم استلام البلاغ وإحالته إلى الجهة المختصة",
    user.id,
  ]);
  if (r.kind === "standard") await assignCluster(id, r.type, r.lat, r.lng);
  const urgent = r.priority === "critical" || r.priority === "high";
  await notifyStaff({
    type: urgent ? "urgent" : "info",
    title: r.kind === "private" ? `بلاغ خاص جديد: ${r.type}` : `بلاغ جديد: ${r.type}`,
    message: `${code} · ${PRIORITY_LABEL[r.priority]}${r.locationLabel ? ` · ${r.locationLabel}` : ""}`,
    link: `/authority?report=${id}`,
  });
  await audit(user.id, "report.create", "report", id, { kind: r.kind, type: r.type, priority: r.priority });
  return { id, code };
}

/**
 * Publish an approved report as a geofenced alert and notify everyone whose
 * last known location lies inside the radius (and who has alerts enabled).
 */
export async function publishAlert(
  actor: SessionUser,
  input: {
    reportId: number | null;
    type: string;
    title: string;
    body: string | null;
    priority: Priority;
    lat: number;
    lng: number;
    locationLabel: string | null;
    radiusKm: number;
  },
) {
  const [alert] = await q<{ id: number }>(
    `insert into alerts (report_id, type, title, body, priority, lat, lng, location_label, radius_km, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
    [input.reportId, input.type, input.title, input.body, input.priority, input.lat, input.lng, input.locationLabel, input.radiusKm, actor.id],
  );
  const targets = await q<{ id: number }>(
    `select id from users
      where last_lat is not null and last_lng is not null
        and coalesce((settings ->> 'alertsEnabled')::boolean, true)
        and ${sqlDistance("$1::float8", "$2::float8", "last_lat", "last_lng")} <= $3::float8`,
    [input.lat, input.lng, input.radiusKm],
  );
  const recipients = await notifyUsers(
    targets.map((t) => t.id),
    {
      type: input.priority === "low" ? "info" : "urgent",
      title: `تنبيه في منطقتك: ${input.title}`,
      message: `${input.locationLabel ? input.locationLabel + " · " : ""}لا تقترب من الهدف وابقَ في مكان آمن`,
      link: `/alerts/${alert.id}`,
    },
  );
  await q(`update alerts set recipients = $2 where id = $1`, [alert.id, recipients]);
  await audit(actor.id, "alert.publish", "alert", alert.id, { reportId: input.reportId, radiusKm: input.radiusKm, recipients });
  return { id: alert.id, recipients };
}

export function reporterLabel(anonymous: boolean) {
  return anonymous ? "مواطن مجهول" : "مُبلّغ موثّق";
}
