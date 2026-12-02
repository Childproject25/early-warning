import { z } from "zod";
import { api, body, HttpError } from "@/lib/server/http";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { notifyStaff } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";
import { DOC_TYPES } from "@/lib/constants";

export const GET = api(async () => {
  const user = await requireUser();
  const docs = await q(
    `select distinct on (doc_type) id, doc_type, file_id, status, note, created_at, reviewed_at
       from documents where user_id = $1 order by doc_type, created_at desc`,
    [user.id],
  );
  return { documents: docs };
});

const schema = z.object({
  docType: z.enum(Object.keys(DOC_TYPES) as [string, ...string[]], { message: "اختر نوع المستند" }),
  fileId: z.string().regex(/^[a-f0-9]{24}$/, "ارفع المستند أولًا"),
});

export const POST = api(async (req) => {
  const user = await requireUser();
  const input = schema.parse(await body(req));
  const file = await one(`select id from files where id = $1 and owner_id = $2`, [input.fileId, user.id]);
  if (!file) throw new HttpError(400, "الملف غير موجود");
  const [row] = await q<{ id: number }>(`insert into documents (user_id, doc_type, file_id) values ($1, $2, $3) returning id`, [
    user.id,
    input.docType,
    input.fileId,
  ]);
  await notifyStaff({ type: "info", title: "مستند جديد بانتظار المراجعة", message: DOC_TYPES[input.docType].label, link: "/authority?tab=documents" });
  await audit(user.id, "document.upload", "document", row.id, { docType: input.docType });
  return { id: row.id };
});
