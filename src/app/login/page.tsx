"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { api } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Button, Input, Label, ErrorBox } from "@/components/ui";
import { AuthShell, nextPath } from "@/components/fields";

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", { body: { phone, password } });
      await mutate("/api/auth/me");
      router.replace(nextPath());
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <AuthShell title={t("تسجيل الدخول")}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="phone">{t("رقم الجوال")}</Label>
          <Input id="phone" inputMode="tel" autoComplete="tel" placeholder="05XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} required dir="ltr" />
        </div>
        <div>
          <Label htmlFor="password">{t("كلمة المرور")}</Label>
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required dir="ltr" />
        </div>
        <ErrorBox error={error} />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {t("دخول")}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {t("ليس لديك حساب؟")}{" "}
          <Link href="/register" className="font-semibold text-primary">
            {t("إنشاء حساب")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
