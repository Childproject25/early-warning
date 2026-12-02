"use client";

import { useEffect, useState } from "react";
import { Shield, Zap, Lock, MapPin, Bell, Smartphone, Download } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Button, Card } from "@/components/ui";

type InstallEvent = Event & { prompt: () => Promise<void> };

export default function AboutPage() {
  const { t } = useI18n();
  const [install, setInstall] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  const features = [
    { icon: Zap, title: "استجابة فورية", d: "إرسال البلاغات للجهات المختصة في ثوانٍ معدودة" },
    { icon: Lock, title: "سرية تامة", d: "حماية كاملة لهوية المبلغين وبياناتهم" },
    { icon: MapPin, title: "تحديد موقع دقيق", d: "تحديد الموقع الجغرافي بدقة عالية" },
    { icon: Bell, title: "تنبيهات ذكية", d: "إشعارات فورية للبلاغات في محيطك" },
  ];
  const steps = [
    ["اكتشف المشكلة", "عند مشاهدة أي حالة طارئة أو مشبوهة"],
    ["أرسل البلاغ", "حدد نوع البلاغ وأضف صورة ووصف مختصر"],
    ["استجابة فورية", "تستلم الجهات المختصة البلاغ مع الموقع الدقيق"],
    ["تنبيه المجتمع", "يتم إشعار المواطنين في المنطقة المحيطة"],
  ];
  return (
    <div>
      <div className="bg-gradient-to-b from-primary/20 to-background px-4 pt-12 pb-8">
        <div className="mx-auto max-w-lg text-center">
          <Shield className="mx-auto mb-6 h-16 w-16 text-primary" />
          <h1 className="mb-4 text-3xl font-bold">{t("عن الإنذار المبكر")}</h1>
          <p className="mx-auto max-w-md text-lg leading-relaxed text-muted-foreground">
            {t("مبادرة تقنية لرفع سرعة الاستجابة للطوارئ عبر إشعارات ذكية تربط بين المجتمع والجهات المختصة")}
          </p>
        </div>
      </div>
      <div className="mx-auto max-w-lg px-4">
        <Card className="mb-6 border-primary/20 bg-primary/10 p-6 text-center">
          <p className="text-xl font-bold leading-relaxed text-primary">&quot;{t("نسعى لبناء مجتمع أكثر أماناً من خلال تسريع التواصل بين المواطنين والجهات الأمنية")}&quot;</p>
        </Card>
        <h2 className="mb-6 text-center text-2xl font-bold">{t("المميزات الرئيسية")}</h2>
        <div className="mb-8 grid gap-4">
          {features.map((f) => (
            <Card key={f.title} className="flex items-start gap-4 p-5">
              <div className="shrink-0 rounded-lg bg-primary/20 p-3">
                <f.icon className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="mb-1 text-lg font-bold">{t(f.title)}</h3>
                <p className="text-sm text-muted-foreground">{t(f.d)}</p>
              </div>
            </Card>
          ))}
        </div>
        <h2 className="mb-6 text-center text-2xl font-bold">{t("كيف يعمل التطبيق؟")}</h2>
        <Card className="mb-8 space-y-6 p-6">
          {steps.map(([title, d], i) => (
            <div key={title} className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{i + 1}</div>
              <div>
                <h3 className="mb-1 font-bold">{t(title)}</h3>
                <p className="text-sm text-muted-foreground">{t(d)}</p>
              </div>
            </div>
          ))}
        </Card>
        <Card className="border-primary/20 bg-gradient-to-br from-primary/10 to-primary/5 p-6 text-center">
          <Smartphone className="mx-auto mb-4 h-12 w-12 text-primary" />
          <h2 className="mb-2 text-xl font-bold">{t("حمّل التطبيق الآن")}</h2>
          <p className="mb-6 text-sm text-muted-foreground">
            {install ? t("ثبّت التطبيق على جهازك ليعمل كتطبيق مستقل ويستقبل التنبيهات") : t("من المتصفح: القائمة ← «إضافة إلى الشاشة الرئيسية»")}
          </p>
          {install && (
            <Button onClick={() => install.prompt().then(() => setInstall(null))}>
              <Download className="h-4 w-4" />
              {t("تثبيت التطبيق")}
            </Button>
          )}
        </Card>
        <div className="mt-8 pb-4 text-center">
          <p className="mb-2 text-sm text-muted-foreground">{t("للاستفسارات والدعم الفني")}</p>
          <a href="mailto:support@earlywarning.sa" className="font-semibold text-primary">
            support@earlywarning.sa
          </a>
        </div>
      </div>
    </div>
  );
}
