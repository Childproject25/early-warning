import { z } from "zod";
import { api, body, HttpError } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/password";
import { createSession } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { phoneSchema, passwordSchema } from "@/lib/server/validate";

/**
 * First-run setup of the authority portal: creates the system administrator while no admin exists.
 * Only reachable on the authority host (see src/proxy.ts); afterwards admins create staff accounts.
 */
const noAdmin = async () => !(await one(`select 1 from users where role = 'admin' limit 1`));

export const GET = api(async () => ({ needsSetup: await noAdmin() }));

export const POST = api(async (req) => {
  const input = z
    .object({
      name: z.string().trim().min(3, "الاسم قصير جدًا").max(80, "الاسم طويل جدًا"),
      phone: phoneSchema,
      password: passwordSchema,
    })
    .parse(await body(req));
  if (!(await noAdmin())) throw new HttpError(409, "تمت تهيئة النظام مسبقًا. سجّل الدخول بحساب مدير النظام.");
  if (await one(`select id from users where phone = $1`, [input.phone])) throw new HttpError(409, "رقم الجوال مسجّل مسبقًا");
  // The insert re-checks inside the same statement so two simultaneous setups cannot both succeed silently.
  const rows = await q<{ id: number }>(
    `insert into users (name, phone, password_hash, role, settings)
     select $1, $2, $3, 'admin', $4::jsonb
      where not exists (select 1 from users where role = 'admin')
     returning id`,
    [input.name, input.phone, await hashPassword(input.password), JSON.stringify({ pushEnabled: true, sound: true, vibration: true, shareLocation: false })],
  );
  if (!rows[0]) throw new HttpError(409, "تمت تهيئة النظام مسبقًا. سجّل الدخول بحساب مدير النظام.");
  await createSession(rows[0].id, "authority");
  await audit(rows[0].id, "system.setup", "user", rows[0].id);
  return { ok: true };
});
