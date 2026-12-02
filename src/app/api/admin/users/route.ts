import { z } from "zod";
import { api, body, HttpError } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { notifyUsers } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";

export const GET = api(async (req) => {
  await requireUser(["admin"]);
  const search = (req.nextUrl.searchParams.get("q") || "").trim();
  const users = await q(
    `select u.id, u.name, u.phone, u.role, u.reliability, u.created_at, u.last_located_at,
            (select count(*)::int from reports r where r.reporter_id = u.id) as reports
       from users u
      where $1 = '' or u.name ilike '%' || $1 || '%' or u.phone like '%' || $1 || '%'
      order by case u.role when 'admin' then 0 when 'officer' then 1 else 2 end, u.created_at desc limit 300`,
    [search],
  );
  return { users };
});

export const PATCH = api(async (req) => {
  const admin = await requireUser(["admin"]);
  const { id, role } = z.object({ id: z.number().int(), role: z.enum(["citizen", "officer", "admin"]) }).parse(await body(req));
  if (id === admin.id) throw new HttpError(400, "لا يمكنك تغيير صلاحيتك بنفسك");
  await q(`update users set role = $2 where id = $1`, [id, role]);
  const label = role === "officer" ? "رجل أمن (لوحة الجهة الأمنية)" : role === "admin" ? "مدير النظام" : "مواطن";
  await notifyUsers([id], { type: "info", title: "تم تحديث صلاحية حسابك", message: label, link: role === "citizen" ? "/" : "/dashboard" });
  await audit(admin.id, "user.role", "user", id, { role });
  return { ok: true };
});
