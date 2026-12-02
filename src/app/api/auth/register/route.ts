import { z } from "zod";
import { api, body, HttpError } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/password";
import { createSession } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { phoneSchema, passwordSchema } from "@/lib/server/validate";

const schema = z.object({
  name: z.string().trim().min(3, "الاسم قصير جدًا").max(80, "الاسم طويل جدًا"),
  phone: phoneSchema,
  password: passwordSchema,
});

export const POST = api(async (req) => {
  const input = schema.parse(await body(req));
  const exists = await one(`select id from users where phone = $1`, [input.phone]);
  if (exists) throw new HttpError(409, "رقم الجوال مسجّل مسبقًا. سجّل الدخول بدلًا من ذلك.");

  // Public sign-up creates citizen accounts only. Staff accounts are created inside the authority portal.
  const role = "citizen";

  const hash = await hashPassword(input.password);
  const [user] = await q<{ id: number; role: string }>(
    `insert into users (name, phone, password_hash, role, settings)
     values ($1, $2, $3, $4, $5::jsonb) returning id, role`,
    [
      input.name,
      input.phone,
      hash,
      role,
      JSON.stringify({ pushEnabled: true, sound: true, vibration: true, shareLocation: true, showNearby: true, alertsEnabled: true }),
    ],
  );
  await createSession(user.id, "citizen");
  await audit(user.id, "user.register", "user", user.id, { role });
  return { ok: true, role: user.role };
});
