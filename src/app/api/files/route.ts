import { api, HttpError } from "@/lib/server/http";
import { requireUser, isStaff } from "@/lib/server/auth";
import { saveUpload } from "@/lib/server/storage";

export const POST = api(async (req) => {
  const user = await requireUser();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "تعذر قراءة الملف المرفوع");
  }
  const file = form.get("file");
  const purpose = String(form.get("purpose") || "report");
  if (!(file instanceof File)) throw new HttpError(400, "لم يتم إرفاق ملف");
  if (purpose === "news" && !isStaff(user)) throw new HttpError(403, "لا تملك صلاحية تنفيذ هذا الإجراء");
  const saved = await saveUpload(file, user.id, purpose, purpose === "news");
  return saved;
});
