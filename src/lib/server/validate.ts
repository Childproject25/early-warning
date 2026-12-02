import { z } from "zod";

export function normalizePhone(raw: string): string {
  let p = raw.replace(/[\s\-()]/g, "");
  // Arabic-Indic digits to Latin
  p = p.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  if (p.startsWith("+966")) p = "0" + p.slice(4);
  else if (p.startsWith("00966")) p = "0" + p.slice(5);
  else if (p.startsWith("966")) p = "0" + p.slice(3);
  else if (/^5\d{8}$/.test(p)) p = "0" + p;
  return p;
}

export const phoneSchema = z
  .string()
  .transform(normalizePhone)
  .pipe(z.string().regex(/^05\d{8}$/, "رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام"));

export const passwordSchema = z.string().min(8, "كلمة المرور 8 أحرف على الأقل").max(100, "كلمة المرور طويلة جدًا");

export const coordsSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const fileIdsSchema = z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(6).default([]);
