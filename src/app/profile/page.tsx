"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { User, Phone, Shield, Bell, FileText, LogOut, LayoutDashboard, Pencil, Check } from "lucide-react";
import { api, useMe } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Button, Card, Switch, Input, Badge } from "@/components/ui";
import { useToast } from "@/components/Providers";

export default function ProfilePage() {
  const { t } = useI18n();
  const router = useRouter();
  const { show } = useToast();
  const { data } = useMe();
  const me = data?.user;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  if (!me) return null;

  async function save(patch: Record<string, unknown>) {
    try {
      await api("/api/me", { method: "PATCH", body: patch });
      await mutate("/api/auth/me");
    } catch (e) {
      show((e as Error).message, "error");
    }
  }
  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    await mutate("/api/auth/me");
    router.replace("/login");
  }
  const roleLabel = me.role === "admin" ? "مدير النظام" : me.role === "officer" ? "رجل أمن" : "مواطن";

  return (
    <div>
      <div className="bg-gradient-to-b from-primary/20 to-background px-4 pt-8 pb-6">
        <div className="mx-auto max-w-lg text-center">
          <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full border-2 border-primary bg-primary/20">
            <User className="h-10 w-10 text-primary" />
          </div>
          <h1 className="mb-1 text-2xl font-bold">{t("حسابي")}</h1>
          <p className="text-sm text-muted-foreground">{t("إدارة الملف الشخصي والإعدادات")}</p>
        </div>
      </div>
      <div className="mx-auto max-w-lg space-y-6 px-4">
        <Card className="-mt-4 p-5 shadow-lg">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <User className="h-5 w-5 text-primary" />
            {t("المعلومات الشخصية")}
            <Badge variant="secondary" className="ms-auto">
              {t(roleLabel)}
            </Badge>
          </h2>
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-lg bg-secondary p-3">
              <User className="h-5 w-5 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">{t("الاسم")}</p>
                {editing ? (
                  <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-9 bg-background" />
                ) : (
                  <p className="font-medium">{me.name}</p>
                )}
              </div>
              <button
                onClick={async () => {
                  if (editing) await save({ name });
                  else setName(me.name);
                  setEditing(!editing);
                }}
                className="rounded p-1 text-primary"
                aria-label={t("تعديل")}
              >
                {editing ? <Check className="h-5 w-5" /> : <Pencil className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-secondary p-3">
              <Phone className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">{t("رقم الجوال")}</p>
                <p className="font-medium" dir="ltr">
                  {me.phone}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <Shield className="h-5 w-5 text-primary" />
            {t("الخصوصية")}
          </h2>
          <div className="flex items-center justify-between rounded-lg bg-secondary p-3">
            <div>
              <p className="mb-1 font-medium">{t("إرسال مجهول")}</p>
              <p className="text-xs text-muted-foreground">{t("إخفاء معلوماتك عند إرسال البلاغات")}</p>
            </div>
            <Switch checked={me.anonymousDefault} onChange={(v) => save({ anonymousDefault: v })} label={t("إرسال مجهول")} />
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <Bell className="h-5 w-5 text-primary" />
            {t("الإشعارات")}
          </h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-lg bg-secondary p-3">
              <p className="font-medium">{t("تنبيهات البلاغات")}</p>
              <Switch checked={me.settings.alertsEnabled !== false} onChange={(v) => save({ settings: { alertsEnabled: v } })} label={t("تنبيهات البلاغات")} />
            </div>
            <div className="flex items-center justify-between rounded-lg bg-secondary p-3">
              <p className="font-medium">{t("الإشعارات الصوتية")}</p>
              <Switch checked={me.settings.sound !== false} onChange={(v) => save({ settings: { sound: v } })} label={t("الإشعارات الصوتية")} />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <FileText className="h-5 w-5 text-primary" />
            {t("الشروط والسياسات")}
          </h2>
          <div className="space-y-1">
            {[
              ["سياسة الخصوصية", "/legal/privacy"],
              ["شروط الاستخدام", "/legal/terms"],
            ].map(([l, h]) => (
              <Link key={h} href={h} className="flex items-center gap-2 rounded-md p-2 hover:bg-secondary">
                <FileText className="h-4 w-4" />
                {t(l)}
              </Link>
            ))}
          </div>
        </Card>

        {me.staff && (
          <Link href="/dashboard">
            <Button className="w-full" size="lg">
              <LayoutDashboard className="h-5 w-5" />
              {t("لوحة الجهة الأمنية")}
            </Button>
          </Link>
        )}
        <Button variant="outline" className="w-full border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground" onClick={logout}>
          <LogOut className="h-4 w-4" />
          {t("تسجيل الخروج")}
        </Button>
        <p className="pb-4 text-center text-xs text-muted-foreground">{t("الإصدار {v}", { v: "1.1.0" })}</p>
      </div>
    </div>
  );
}
