"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { mutate } from "swr";
import { Settings, Bell, MapPin, Moon, Globe, Shield } from "lucide-react";
import { api, useMe, enablePush, disablePush, getPrefs, setPrefs } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Card, PageHeader, Switch, Select } from "@/components/ui";
import { useToast } from "@/components/Providers";

function Item({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="font-medium">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
        <Icon className="h-5 w-5 text-primary" />
        {title}
      </h2>
      <Card className="space-y-4 p-4">{children}</Card>
    </div>
  );
}

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const { show } = useToast();
  const { data } = useMe();
  const me = data?.user;
  const [dark, setDark] = useState(true);
  const [pushOn, setPushOn] = useState(false);
  const pushSupported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only preference read after hydration
    setDark(getPrefs().dark !== false);
    navigator.serviceWorker?.getRegistration().then((r) => r?.pushManager.getSubscription().then((s) => setPushOn(!!s)));
  }, []);
  if (!me) return null;

  async function save(patch: Record<string, unknown>) {
    try {
      await api("/api/me", { method: "PATCH", body: patch });
      await mutate("/api/auth/me");
    } catch (e) {
      show((e as Error).message, "error");
    }
  }

  async function togglePush(v: boolean) {
    try {
      if (v) {
        if (!data?.vapidPublicKey) return show(t("الإشعارات الفورية غير مفعلة على الخادم بعد"), "error");
        const ok = await enablePush(data.vapidPublicKey);
        if (!ok) return show(t("لم يتم منح إذن الإشعارات في المتصفح"), "error");
      } else await disablePush();
      setPushOn(v);
      await save({ settings: { pushEnabled: v } });
    } catch (e) {
      show((e as Error).message, "error");
    }
  }

  return (
    <div>
      <PageHeader icon={Settings} title={t("الإعدادات")} subtitle={t("تخصيص التطبيق حسب احتياجاتك")} />
      <div className="mx-auto mt-6 max-w-lg space-y-6 px-4">
        <Section icon={Bell} title={t("الإشعارات")}>
          <Item label={t("إشعارات فورية")} hint={pushSupported ? t("تصلك حتى عند إغلاق التطبيق") : t("المتصفح لا يدعم الإشعارات الفورية")}>
            <Switch checked={pushOn} onChange={togglePush} disabled={!pushSupported} label={t("إشعارات فورية")} />
          </Item>
          <Item label={t("الصوت")}>
            <Switch checked={me.settings.sound !== false} onChange={(v) => save({ settings: { sound: v } })} label={t("الصوت")} />
          </Item>
          <Item label={t("الاهتزاز")}>
            <Switch checked={me.settings.vibration !== false} onChange={(v) => save({ settings: { vibration: v } })} label={t("الاهتزاز")} />
          </Item>
        </Section>
        <Section icon={MapPin} title={t("الموقع والخصوصية")}>
          <Item label={t("مشاركة الموقع")} hint={t("لاستقبال التنبيهات الخاصة بمنطقتك فقط")}>
            <Switch checked={me.settings.shareLocation !== false} onChange={(v) => save({ settings: { shareLocation: v } })} label={t("مشاركة الموقع")} />
          </Item>
          <Item label={t("إرسال مجهول")}>
            <Switch checked={me.anonymousDefault} onChange={(v) => save({ anonymousDefault: v })} label={t("إرسال مجهول")} />
          </Item>
          <Item label={t("إظهار البلاغات القريبة")} hint={t("عند الإيقاف تظهر فقط التنبيهات التي تشمل موقعك")}>
            <Switch checked={me.settings.showNearby !== false} onChange={(v) => save({ settings: { showNearby: v } })} label={t("إظهار البلاغات القريبة")} />
          </Item>
        </Section>
        <Section icon={Moon} title={t("المظهر")}>
          <Item label={t("الوضع الليلي")}>
            <Switch checked={dark} onChange={(v) => setDark(setPrefs({ dark: v }).dark !== false)} label={t("الوضع الليلي")} />
          </Item>
        </Section>
        <Section icon={Globe} title={t("عام")}>
          <Item label={t("اللغة")}>
            <Select value={lang} onChange={(e) => setLang(e.target.value as "ar" | "en")} className="w-36">
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </Select>
          </Item>
        </Section>
        <Section icon={Shield} title={t("الأمان والسياسات")}>
          {[
            ["سياسة الخصوصية", "/legal/privacy"],
            ["شروط الاستخدام", "/legal/terms"],
            ["الأسئلة الشائعة", "/legal/faq"],
          ].map(([l, h]) => (
            <Link key={h} href={h} className="block rounded-md p-2 text-start hover:bg-secondary">
              {t(l)}
            </Link>
          ))}
        </Section>
        <Card className="p-4 text-center text-sm text-muted-foreground">{t("الإصدار {v}", { v: "1.1.0" })}</Card>
      </div>
    </div>
  );
}
