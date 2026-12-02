import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { notifyUsers } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";

/** General notice to every user (e.g. app update, public awareness message). */
export const POST = api(async (req) => {
  const user = await requireUser(["officer", "admin"]);
  const input = z
    .object({
      title: z.string().trim().min(3, "اكتب عنوان الإشعار").max(120),
      message: z.string().trim().max(300).optional(),
      type: z.enum(["info", "warning", "success", "urgent"]).default("info"),
    })
    .parse(await body(req));
  const users = await q<{ id: number }>(`select id from users`);
  const sent = await notifyUsers(
    users.map((u) => u.id),
    { type: input.type, title: input.title, message: input.message, link: "/notifications" },
  );
  await audit(user.id, "broadcast", "notification", null, { sent, title: input.title });
  return { sent };
});
