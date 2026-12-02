"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { Shield, Lock, ShieldCheck } from "lucide-react";
import { api, useApi } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { AUTHORITY_BASE } from "@/lib/portal";
import { Button, Card, Input, Label, ErrorBox, Loading } from "@/components/ui";

function nextPortalPath() {
  if (typeof window === "undefined") return AUTHORITY_BASE;
  const n = new URLSearchParams(window.location.search).get("next");
  return n && n.startsWith(AUTHORITY_BASE) && !n.startsWith("//") ? n : AUTHORITY_BASE;
}

/** Staff sign-in for the authority portal, plus one-time creation of the system administrator. */
export default function PortalLoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { data: setup, isLoading } = useApi<{ needsSetup: boolean }>("/api/authority/setup");
  const [f, setF] = useState({ name: "", phone: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const needsSetup = !!setup?.needsSetup;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (needsSetup && f.password !== f.confirm) return setError(new Error(t("كلمتا المرور غير متطابقتين")));
    setBusy(true);
    try {
      if (needsSetup) await api("/api/authority/setup", { body: { name: f.name, phone: f.phone, password: f.password } });
      else await api("/api/auth/login", { body: { phone: f.phone, password: f.password } });
      await mutate("/api/auth/me");
      router.replace(needsSetup ? AUTHORITY_BASE : nextPortalPath());
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-primary/15 via-background to-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <Shield className="h-9 w-9" />
          </span>
          <h1 className="text-2xl font-bold">{t("بوابة الجهة الأمنية")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("الإنذار المبكر")}</p>
        </div>
        <Card className="p-6">
          {isLoading && !setup ? (
            <Loading />
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                {needsSetup ? <ShieldCheck className="h-5 w-5 text-primary" /> : <Lock className="h-5 w-5 text-primary" />}
                {t(needsSetup ? "تهيئة النظام: إنشاء حساب مدير النظام" : "دخول المخوّلين")}
              </h2>
              {needsSetup && (
                <>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {t("لا يوجد مدير للنظام بعد. الحساب الذي تنشئه الآن يصبح مدير النظام، ويضيف حسابات رجال الأمن من داخل البوابة.")}
                  </p>
                  <div>
                    <Label htmlFor="name">{t("الاسم الكامل")}</Label>
                    <Input id="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
                  </div>
                </>
              )}
              <div>
                <Label htmlFor="phone">{t("رقم الجوال")}</Label>
                <Input id="phone" inputMode="tel" autoComplete="username" placeholder="05XXXXXXXX" dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required />
              </div>
              <div>
                <Label htmlFor="password">{t("كلمة المرور")}</Label>
                <Input
                  id="password"
                  type="password"
                  dir="ltr"
                  autoComplete={needsSetup ? "new-password" : "current-password"}
                  value={f.password}
                  onChange={(e) => setF({ ...f, password: e.target.value })}
                  required
                />
              </div>
              {needsSetup && (
                <div>
                  <Label htmlFor="confirm">{t("تأكيد كلمة المرور")}</Label>
                  <Input id="confirm" type="password" dir="ltr" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} required />
                </div>
              )}
              <ErrorBox error={error} />
              <Button type="submit" size="lg" className="w-full" loading={busy}>
                {t(needsSetup ? "إنشاء حساب مدير النظام" : "دخول")}
              </Button>
            </form>
          )}
        </Card>
        <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
          {t("هذه البوابة مخصصة لمنسوبي الجهة الأمنية المخوّلين فقط، وجميع عمليات الدخول مسجّلة.")}
        </p>
      </div>
    </div>
  );
}
