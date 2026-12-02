import { api, param, HttpError } from "@/lib/server/http";
import { getUser, isStaff } from "@/lib/server/auth";
import { getFileRow, fileBody } from "@/lib/server/storage";

/** Files are private: only the uploader and staff may read them (news images are public). */
export const GET = api(async (req, ctx) => {
  const id = await param(ctx);
  const row = await getFileRow(id);
  if (!row) throw new HttpError(404, "الملف غير موجود");
  if (!row.is_public) {
    const user = await getUser();
    if (!user) throw new HttpError(401, "يجب تسجيل الدخول أولًا");
    if (row.owner_id !== user.id && !isStaff(user)) throw new HttpError(403, "لا تملك صلاحية عرض هذا الملف");
  }
  const data = await fileBody(row);
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new Response(data, {
    headers: {
      "Content-Type": row.mime,
      "Cache-Control": row.is_public ? "public, max-age=86400" : "private, max-age=300",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(row.name)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});
