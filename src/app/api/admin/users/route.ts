import { z } from "zod";
import { api, body, HttpError } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/password";
import { phoneSchema, passwordSchema } from "@/lib/server/validate";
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

/** Admin creates an officer or admin account (staff accounts never come from public sign-up). */
export const POST = api(async (req) => {
  const admin = await requireUser(["admin"]);
  const input = z
    .object({
      name: z.string().trim().min(3, "الاسم قصير جدًا").max(80, "الاسم طويل جدًا"),
      phone: phoneSchema,
      password: passwordSchema,
      role: z.enum(["officer", "admin"]),
    })
    .parse(await body(req));
  if (await one(`select id from users where phone = $1`, [input.phone])) throw new HttpError(409, "رقم الجوال مسجّل مسبقًا");
  const [user] = await q<{ id: number }>(
    `insert into users (name, phone, password_hash, role, settings) values ($1, $2, $3, $4, $5::jsonb) returning id`,
    [input.name, input.phone, await hashPassword(input.password), input.role, JSON.stringify({ pushEnabled: true, sound: true, vibration: true, shareLocation: false })],
  );
  await audit(admin.id, "user.create", "user", user.id, { role: input.role });
  return { ok: true, id: user.id };
});

export const PATCH = api(async (req) => {
  const admin = await requireUser(["admin"]);
  const { id, role } = z.object({ id: z.number().int(), role: z.enum(["citizen", "officer", "admin"]) }).parse(await body(req));
  if (id === admin.id) throw new HttpError(400, "لا يمكنك تغيير صلاحيتك بنفسك");
  await q(`update users set role = $2 where id = $1`, [id, role]);
  // Changing between citizen and staff moves the account to the other portal (its current session ends there).
  const label = role === "officer" ? "رجل أمن" : role === "admin" ? "مدير النظام" : "مواطن";
  await notifyUsers([id], { type: "info", title: "تم تحديث صلاحية حسابك", message: label, link: role === "citizen" ? "/" : "/authority" });
  await audit(admin.id, "user.role", "user", id, { role });
  return { ok: true };
});
