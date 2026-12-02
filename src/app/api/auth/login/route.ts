import { z } from "zod";
import { api, body, HttpError } from "@/lib/server/http";
import { one } from "@/lib/server/db";
import { verifyPassword } from "@/lib/server/password";
import { createSession } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { normalizePhone } from "@/lib/server/validate";

const schema = z.object({ phone: z.string().min(1, "أدخل رقم الجوال"), password: z.string().min(1, "أدخل كلمة المرور") });

export const POST = api(async (req) => {
  const input = schema.parse(await body(req));
  const user = await one<{ id: number; password_hash: string }>(`select id, password_hash from users where phone = $1`, [
    normalizePhone(input.phone),
  ]);
  if (!user || !(await verifyPassword(input.password, user.password_hash))) {
    throw new HttpError(401, "رقم الجوال أو كلمة المرور غير صحيحة");
  }
  await createSession(user.id);
  await audit(user.id, "user.login", "user", user.id);
  return { ok: true };
});
