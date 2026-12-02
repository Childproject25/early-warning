"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Send } from "lucide-react";
import { api, useMe } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { REPORT_TYPES, RADIUS_OPTIONS } from "@/lib/constants";
import { Button, Card, Label, Select, Textarea, Switch, PageHeader, ErrorBox, cn } from "@/components/ui";
import { Uploader, LocationField, CharCount, type Uploaded, type Loc } from "@/components/fields";

export default function ReportPage() {
  const { t } = useI18n();
  const { data: me } = useMe();
  const [type, setType] = useState("");
  const [radius, setRadius] = useState<number | null>(null);
  const [files, setFiles] = useState<Uploaded[]>([]);
  const [description, setDescription] = useState("");
  const [loc, setLoc] = useState<Loc | null>(null);
  const [anonChoice, setAnonymous] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState<{ id: number; code: string } | null>(null);

  const anonymous = anonChoice ?? me?.user?.anonymousDefault ?? false;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!type) return setError(new Error(t("اختر نوع البلاغ")));
    if (!radius) return setError(new Error(t("اختر نطاق البلاغ")));
    if (!loc) return setError(new Error(t("حدد موقع البلاغ")));
    setBusy(true);
    try {
      const res = await api<{ id: number; code: string }>("/api/reports", {
        body: { type, radiusKm: radius, description, lat: loc.lat, lng: loc.lng, locationLabel: loc.label, anonymous, fileIds: files.map((f) => f.id) },
      });
      setDone(res);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="flex min-h-[80dvh] items-center justify-center px-4">
        <Card className="w-full max-w-md border-success/20 bg-success/10 p-8 text-center">
          <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-success" />
          <h2 className="mb-2 text-2xl font-bold">{t("تم إرسال البلاغ بنجاح")}</h2>
          <p className="mb-4 text-muted-foreground">
            {t("رقم البلاغ:")} <span className="font-bold text-primary" dir="ltr">{done.code}</span>
          </p>
          <p className="mb-6 text-sm text-muted-foreground">{t("سيتم إشعار الجهات المختصة فوراً")}</p>
          <div className="flex gap-2">
            <Link href={`/my-reports/${done.id}`} className="flex-1">
              <Button className="w-full">{t("متابعة البلاغ")}</Button>
            </Link>
            <Link href="/" className="flex-1">
              <Button variant="outline" className="w-full">
                {t("الرئيسية")}
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader tone="destructive" icon={AlertTriangle} title={t("إرسال بلاغ جديد")} subtitle={t("جميع البلاغات سرية ويتم معالجتها فوراً")} />
      <form onSubmit={submit} className="mx-auto max-w-lg px-4">
        <Card className="space-y-6 p-6">
          <div>
            <Label htmlFor="type" className="text-base">
              {t("نوع البلاغ *")}
            </Label>
            <Select id="type" value={type} onChange={(e) => setType(e.target.value)} required>
              <option value="" disabled>
                {t("اختر نوع البلاغ")}
              </option>
              {REPORT_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(x)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label className="text-base">{t("نطاق البلاغ (كم) *")}</Label>
            <div className="grid grid-cols-3 gap-3">
              {RADIUS_OPTIONS.map((r) => (
                <Button
                  key={r}
                  type="button"
                  variant={radius === r ? "default" : "outline"}
                  className={cn("h-12 text-lg font-bold", radius === r && "scale-105 shadow-lg shadow-primary/50")}
                  onClick={() => setRadius(r)}
                >
                  {r} {t("كم")}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t("يُنبَّه المستخدمون داخل هذا النطاق بعد تحقق الجهة المختصة")}</p>
          </div>
          <div>
            <Label className="text-base">{t("صورة أو مستند")}</Label>
            <Uploader purpose="report" value={files} onChange={setFiles} max={4} />
          </div>
          <div>
            <Label htmlFor="description" className="text-base">
              {t("وصف إضافي (اختياري)")}
            </Label>
            <Textarea
              id="description"
              maxLength={140}
              placeholder={t("أضف تفاصيل إضافية عن البلاغ (140 حرف كحد أقصى)")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <CharCount value={description} max={140} />
          </div>
          <div>
            <Label className="text-base">{t("الموقع")}</Label>
            <LocationField value={loc} onChange={setLoc} radiusKm={radius ?? undefined} />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-secondary p-3">
            <div>
              <p className="mb-1 font-medium">{t("إرسال مجهول")}</p>
              <p className="text-xs text-muted-foreground">{t("إخفاء معلوماتك عند إرسال البلاغات")}</p>
            </div>
            <Switch checked={anonymous} onChange={setAnonymous} label={t("إرسال مجهول")} />
          </div>
          <ErrorBox error={error} />
          <Button type="submit" variant="destructive" size="lg" className="h-14 w-full text-lg font-bold shadow-lg shadow-destructive/50" loading={busy}>
            <Send className="h-5 w-5" />
            {t("إرسال البلاغ")}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {t("بإرسال البلاغ، أنت توافق على")}{" "}
            <Link href="/legal/terms" className="text-primary underline">
              {t("شروط الاستخدام")}
            </Link>
          </p>
        </Card>
      </form>
    </div>
  );
}
