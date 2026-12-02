import { z } from "zod";
import { api, body, HttpError } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { notifyUsers } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";
import { NEWS_CATEGORIES } from "@/lib/constants";

export const GET = api(async () => {
  await requireUser();
  const news = await q(`select id, title, summary, content, category, type, created_at from news order by created_at desc limit 60`);
  return { news };
});

const schema = z.object({
  title: z.string().trim().min(3, "العنوان قصير جدًا").max(120),
  summary: z.string().trim().min(5, "الملخص قصير جدًا").max(240),
  content: z.string().trim().min(5, "المحتوى قصير جدًا").max(4000),
  category: z.enum(NEWS_CATEGORIES.map((c) => c.category) as [string, ...string[]]),
  notify: z.boolean().optional(),
});

export const POST = api(async (req) => {
  const user = await requireUser(["officer", "admin"]);
  const input = schema.parse(await body(req));
  const type = NEWS_CATEGORIES.find((c) => c.category === input.category)?.type ?? "info";
  const [row] = await q<{ id: number }>(
    `insert into news (title, summary, content, category, type, created_by) values ($1, $2, $3, $4, $5, $6) returning id`,
    [input.title, input.summary, input.content, input.category, type, user.id],
  );
  let notified = 0;
  if (input.notify) {
    const users = await q<{ id: number }>(`select id from users`);
    notified = await notifyUsers(
      users.map((u) => u.id),
      { type: type === "warning" ? "warning" : type === "success" ? "success" : "info", title: input.title, message: input.summary, link: "/news" },
    );
  }
  await audit(user.id, "news.publish", "news", row.id, { notified });
  return { id: row.id, notified };
});

export const DELETE = api(async (req) => {
  const user = await requireUser(["officer", "admin"]);
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id)) throw new HttpError(400, "معرّف غير صالح");
  await q(`delete from news where id = $1`, [id]);
  await audit(user.id, "news.delete", "news", id);
  return { ok: true };
});
