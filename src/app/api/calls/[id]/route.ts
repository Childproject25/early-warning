import { z } from "zod";
import { api, body, intParam, HttpError } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { requireUser, isStaff } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";

async function load(id: number) {
  const call = await one(
    `select c.id, c.caller_id, c.officer_id, c.mode, c.status, c.offer, c.answer, c.created_at, c.answered_at, c.ended_at,
            u.name as caller_name, u.phone as caller_phone, c.lat, c.lng
       from calls c join users u on u.id = c.caller_id where c.id = $1`,
    [id],
  );
  if (!call) throw new HttpError(404, "المكالمة غير موجودة");
  // Unanswered calls expire after two minutes.
  if (call.status === "ringing" && Date.now() - new Date(call.created_at).getTime() > 120_000) {
    await q(`update calls set status = 'missed', ended_at = now() where id = $1 and status = 'ringing'`, [id]);
    call.status = "missed";
  }
  return call;
}

export const GET = api(async (req, ctx) => {
  const user = await requireUser();
  const call = await load(await intParam(ctx));
  if (call.caller_id !== user.id && !isStaff(user)) throw new HttpError(403, "لا تملك صلاحية");
  if (!isStaff(user)) delete call.caller_phone;
  return { call };
});

const schema = z.object({ action: z.enum(["answer", "end"]), answer: z.string().max(20000).optional() });

export const PATCH = api(async (req, ctx) => {
  const user = await requireUser();
  const id = await intParam(ctx);
  const call = await load(id);
  const input = schema.parse(await body(req));
  if (input.action === "answer") {
    if (!isStaff(user)) throw new HttpError(403, "لا تملك صلاحية الرد");
    if (call.status !== "ringing") throw new HttpError(409, "لم تعد المكالمة متاحة");
    if (!input.answer) throw new HttpError(400, "بيانات الاتصال ناقصة");
    await q(`update calls set status = 'active', answer = $2, officer_id = $3, answered_at = now() where id = $1`, [id, input.answer, user.id]);
    await audit(user.id, "call.answer", "call", id);
  } else {
    if (call.caller_id !== user.id && !isStaff(user)) throw new HttpError(403, "لا تملك صلاحية");
    const status = call.status === "ringing" ? "cancelled" : "ended";
    await q(`update calls set status = $2, ended_at = now() where id = $1 and status in ('ringing','active')`, [id, status]);
    await audit(user.id, "call.end", "call", id, { status });
  }
  return { ok: true };
});
