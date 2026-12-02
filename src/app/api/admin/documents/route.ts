import { z } from "zod";
import { api, body, HttpError } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { notifyUsers } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";
import { DOC_TYPES } from "@/lib/constants";

export const GET = api(async (req) => {
  await requireUser(["officer", "admin"]);
  const status = req.nextUrl.searchParams.get("status") || "pending";
  const documents = await q(
    `select d.id, d.doc_type, d.file_id, d.status, d.note, d.created_at, d.reviewed_at, u.name as user_name, u.phone as user_phone,
            f.mime, f.name as file_name
       from documents d join users u on u.id = d.user_id left join files f on f.id = d.file_id
      where ($1 = 'all' or d.status = $1) order by d.created_at desc limit 200`,
    [status],
  );
  return { documents };
});

export const PATCH = api(async (req) => {
  const user = await requireUser(["officer", "admin"]);
  const input = z
    .object({ id: z.number().int(), status: z.enum(["approved", "rejected"]), note: z.string().trim().max(300).optional() })
    .parse(await body(req));
  if (input.status === "rejected" && !input.note) throw new HttpError(400, "اذكر سبب الرفض");
  const [doc] = await q<{ user_id: number; doc_type: string }>(
    `update documents set status = $2, note = $3, reviewed_by = $4, reviewed_at = now() where id = $1 returning user_id, doc_type`,
    [input.id, input.status, input.note ?? null, user.id],
  );
  if (!doc) throw new HttpError(404, "المستند غير موجود");
  const label = DOC_TYPES[doc.doc_type]?.label ?? "المستند";
  await notifyUsers([doc.user_id], {
    type: input.status === "approved" ? "success" : "warning",
    title: input.status === "approved" ? `تم اعتماد ${label}` : `يلزم إعادة رفع ${label}`,
    message: input.note,
    link: "/documents",
  });
  await audit(user.id, `document.${input.status}`, "document", input.id);
  return { ok: true };
});
