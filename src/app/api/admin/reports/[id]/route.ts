import { z } from "zod";
import { api, body, intParam, HttpError } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { notifyUsers } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";
import { publishAlert, codeFor } from "@/lib/server/reports";
import { adjustReliability, confidenceScore } from "@/lib/server/triage";
import { PRIORITIES, RADIUS_OPTIONS, REPORT_STATUS_LABEL } from "@/lib/constants";

export const GET = api(async (req, ctx) => {
  const user = await requireUser(["officer", "admin"]);
  const id = await intParam(ctx);
  const r = await one(
    `select r.*, u.name as reporter_name, u.phone as reporter_phone, u.reliability
       from reports r left join users u on u.id = r.reporter_id where r.id = $1`,
    [id],
  );
  if (!r) throw new HttpError(404, "البلاغ غير موجود");
  const [files, events, cluster, sightings, alerts] = await Promise.all([
    q(`select f.id, f.name, f.mime, f.size from report_files rf join files f on f.id = rf.file_id where rf.report_id = $1`, [id]),
    q(
      `select e.status, e.note, e.public, e.created_at, u.name as actor from report_events e
         left join users u on u.id = e.actor_id where e.report_id = $1 order by e.created_at asc`,
      [id],
    ),
    q(
      `select id, code, status, location_label, created_at, lat, lng from reports
        where cluster_id = $1 and id <> $2 order by created_at asc`,
      [r.cluster_id ?? -1, id],
    ),
    q(
      `select s.id, s.target_type, s.description, s.lat, s.lng, s.location_label, s.file_id, s.status, s.created_at
         from sightings s where s.report_id = $1 order by s.created_at desc`,
      [id],
    ),
    q(`select id, status, radius_km, recipients, created_at, closed_at from alerts where report_id = $1 order by created_at desc`, [id]),
  ]);
  // Anonymous reporters stay hidden from officers; only the administrator may see identity (audited).
  const reveal = !r.anonymous || user.role === "admin";
  if (r.anonymous && user.role === "admin") await audit(user.id, "report.reveal_identity", "report", id);
  const report = {
    ...r,
    reporter_name: reveal ? r.reporter_name : null,
    reporter_phone: reveal ? r.reporter_phone : null,
    confidence: confidenceScore({
      reliability: r.reliability,
      clusterSize: cluster.length + 1,
      mediaCount: files.length,
      confirmations: r.confirmations,
      hasLocation: r.lat != null,
    }),
  };
  delete (report as Record<string, unknown>).reporter_id;
  return { report, files, events, cluster, sightings, alerts };
});

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("approve"),
    radiusKm: z.number().refine((v) => (RADIUS_OPTIONS as readonly number[]).includes(v), "اختر نطاق التنبيه"),
    priority: z.enum(PRIORITIES as [string, ...string[]]),
    title: z.string().trim().min(2).max(120).optional(),
    body: z.string().trim().max(500).optional(),
    note: z.string().trim().max(500).optional(),
  }),
  z.object({ action: z.literal("process"), note: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("complete"), note: z.string().trim().max(500).optional(), cascade: z.boolean().optional() }),
  z.object({ action: z.literal("reject"), note: z.string().trim().min(3, "اذكر سبب عدم التأكيد").max(500) }),
  z.object({ action: z.literal("priority"), priority: z.enum(PRIORITIES as [string, ...string[]]) }),
  z.object({ action: z.literal("note"), note: z.string().trim().min(1).max(1000) }),
]);

async function setStatus(id: number, status: string, note: string | null, actorId: number, isPublic = true) {
  await q(`update reports set status = $2, officer_note = coalesce($3, officer_note), updated_at = now() where id = $1`, [id, status, note]);
  await q(`insert into report_events (report_id, status, note, actor_id, public) values ($1, $2, $3, $4, $5)`, [
    id,
    status,
    note,
    actorId,
    isPublic,
  ]);
}

export const PATCH = api(async (req, ctx) => {
  const user = await requireUser(["officer", "admin"]);
  const id = await intParam(ctx);
  const r = await one(`select * from reports where id = $1`, [id]);
  if (!r) throw new HttpError(404, "البلاغ غير موجود");
  const input = schema.parse(await body(req));
  const code = r.code || codeFor(id);
  const link = `/my-reports/${id}`;

  switch (input.action) {
    case "approve": {
      if (r.kind !== "standard") throw new HttpError(400, "البلاغات الخاصة لا تُنشر للمجتمع");
      if (r.lat == null || r.lng == null) throw new HttpError(400, "البلاغ بلا موقع، لا يمكن إطلاق تنبيه جغرافي");
      if (r.status === "completed" || r.status === "rejected") throw new HttpError(409, "البلاغ مغلق");
      await q(`update reports set priority = $2 where id = $1`, [id, input.priority]);
      const alert = await publishAlert(user, {
        reportId: id,
        type: r.type,
        title: input.title || r.type,
        body: input.body || r.description || null,
        priority: input.priority as never,
        lat: r.lat,
        lng: r.lng,
        locationLabel: r.location_label,
        radiusKm: input.radiusKm,
      });
      await setStatus(id, "processing", input.note || "تم التحقق من البلاغ وإطلاق تنبيه للمجتمع المحيط", user.id);
      await notifyUsers([r.reporter_id], {
        type: "success",
        title: `تم قبول بلاغك ${code}`,
        message: "تم قبول بلاغك وجاري التعامل معه",
        link,
      });
      await audit(user.id, "report.approve", "report", id, { alertId: alert.id, recipients: alert.recipients });
      return { ok: true, alert };
    }
    case "process": {
      await setStatus(id, "processing", input.note || "البلاغ قيد المعالجة لدى الجهة المختصة", user.id);
      await notifyUsers([r.reporter_id], { type: "success", title: `تم قبول بلاغك ${code}`, message: "بلاغك قيد المعالجة", link });
      await audit(user.id, "report.process", "report", id);
      return { ok: true };
    }
    case "complete": {
      const note = input.note || "تم حل البلاغ بنجاح";
      const ids: number[] = [id];
      if (input.cascade && r.cluster_id) {
        const members = await q<{ id: number }>(
          `select id from reports where cluster_id = $1 and id <> $2 and status in ('review','processing')`,
          [r.cluster_id, id],
        );
        ids.push(...members.map((m) => m.id));
      }
      for (const rid of ids) {
        const rep = await one(`select id, code, reporter_id from reports where id = $1`, [rid]);
        if (!rep) continue;
        await setStatus(rid, "completed", note, user.id);
        await q(`update alerts set status = 'closed', closed_at = now() where report_id = $1 and status = 'active'`, [rid]);
        await adjustReliability(rep.reporter_id, 10);
        await notifyUsers([rep.reporter_id], {
          type: "success",
          title: `تم إغلاق البلاغ ${rep.code}`,
          message: `${note} - شكرًا لتعاونك`,
          link: `/my-reports/${rid}`,
        });
      }
      await audit(user.id, "report.complete", "report", id, { cascade: ids.length - 1 });
      return { ok: true, closed: ids.length };
    }
    case "reject": {
      await setStatus(id, "rejected", input.note, user.id);
      await q(`update alerts set status = 'closed', closed_at = now() where report_id = $1 and status = 'active'`, [id]);
      await adjustReliability(r.reporter_id, -10);
      await notifyUsers([r.reporter_id], {
        type: "info",
        title: `تحديث على البلاغ ${code}`,
        message: `${REPORT_STATUS_LABEL.rejected}: ${input.note}`,
        link,
      });
      await audit(user.id, "report.reject", "report", id);
      return { ok: true };
    }
    case "priority": {
      await q(`update reports set priority = $2, updated_at = now() where id = $1`, [id, input.priority]);
      await audit(user.id, "report.priority", "report", id, { priority: input.priority });
      return { ok: true };
    }
    case "note": {
      await q(`insert into report_events (report_id, status, note, actor_id, public) values ($1, 'note', $2, $3, false)`, [id, input.note, user.id]);
      await audit(user.id, "report.note", "report", id);
      return { ok: true };
    }
  }
});
