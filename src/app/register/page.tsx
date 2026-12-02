"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { api } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Button, Input, Label, ErrorBox } from "@/components/ui";
import { AuthShell } from "@/components/fields";

export default function RegisterPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [f, setF] = useState({ name: "", phone: "", password: "", confirm: "" });
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.password !== f.confirm) return setError(new Error(t("كلمتا المرور غير متطابقتين")));
    if (!agree) return setError(new Error(t("يجب الموافقة على شروط الاستخدام وسياسة الخصوصية")));
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/register", { body: { name: f.name, phone: f.phone, password: f.password } });
      await mutate("/api/auth/me");
      router.replace("/");
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <AuthShell title={t("إنشاء حساب")}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="name">{t("الاسم الكامل")}</Label>
          <Input id="name" autoComplete="name" value={f.name} onChange={set("name")} required />
        </div>
        <div>
          <Label htmlFor="phone">{t("رقم الجوال")}</Label>
          <Input id="phone" inputMode="tel" autoComplete="tel" placeholder="05XXXXXXXX" value={f.phone} onChange={set("phone")} required dir="ltr" />
        </div>
        <div>
          <Label htmlFor="password">{t("كلمة المرور")}</Label>
          <Input id="password" type="password" autoComplete="new-password" minLength={8} value={f.password} onChange={set("password")} required dir="ltr" />
          <p className="mt-1 text-xs text-muted-foreground">{t("8 أحرف على الأقل")}</p>
        </div>
        <div>
          <Label htmlFor="confirm">{t("تأكيد كلمة المرور")}</Label>
          <Input id="confirm" type="password" autoComplete="new-password" value={f.confirm} onChange={set("confirm")} required dir="ltr" />
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            {t("أوافق على")}{" "}
            <Link href="/legal/terms" className="text-primary underline">
              {t("شروط الاستخدام")}
            </Link>{" "}
            {t("و")}{" "}
            <Link href="/legal/privacy" className="text-primary underline">
              {t("سياسة الخصوصية")}
            </Link>
          </span>
        </label>
        <ErrorBox error={error} />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {t("إنشاء الحساب")}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {t("لديك حساب؟")}{" "}
          <Link href="/login" className="font-semibold text-primary">
            {t("تسجيل الدخول")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
