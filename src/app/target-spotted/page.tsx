"use client";

import { useEffect, useState } from "react";
import { Target, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { TARGET_TYPES } from "@/lib/constants";
import { Button, Card, Input, Label, Select, Textarea, PageHeader, ErrorBox } from "@/components/ui";
import { Uploader, LocationField, type Uploaded, type Loc } from "@/components/fields";

export default function TargetSpottedPage() {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  const [alertId, setAlertId] = useState<number | null>(null);
  const [type, setType] = useState<string>(TARGET_TYPES[0]);
  const [desc, setDesc] = useState("");
  const [loc, setLoc] = useState<Loc | null>(null);
  const [photo, setPhoto] = useState<Uploaded[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- query string read after hydration
    if (sp.get("code")) setCode(sp.get("code")!);
    if (sp.get("alert")) setAlertId(Number(sp.get("alert")));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!loc) return setError(new Error(t("تعذر تحديد موقعك")));
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ linkedReport: string | null }>("/api/sightings", {
        body: { reportCode: code || null, alertId, targetType: type, description: desc, lat: loc.lat, lng: loc.lng, locationLabel: loc.label, fileId: photo[0]?.id ?? null },
      });
      setDone(res.linkedReport);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (done !== undefined) {
    return (
      <div className="flex min-h-[80dvh] items-center justify-center px-4">
        <Card className="w-full max-w-md border-success/20 bg-success/10 p-8 text-center">
          <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-success" />
          <h2 className="mb-2 text-2xl font-bold">{t("تم إرسال تأكيد رصد الهدف بنجاح")}</h2>
          {done && (
            <p className="mb-2 text-muted-foreground">
              {t("تم ربطه بالبلاغ")} <span dir="ltr">{done}</span>
            </p>
          )}
          <p className="text-sm text-muted-foreground">{t("ابقَ في مكان آمن ولا تقترب من الهدف")}</p>
          <Button className="mt-6" variant="outline" onClick={() => (setDone(undefined), setDesc(""), setPhoto([]))}>
            {t("رجوع")}
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader icon={Target} title={t("قمت برصد الهدف")} subtitle={t("أبلغ فورًا عند رصد مركبة مسروقة أو شخص مطلوب")} />
      <form onSubmit={submit} className="mx-auto mt-6 max-w-lg space-y-4 px-4">
        <Card className="border-destructive/20 bg-destructive/10 p-6">
          <div className="mb-2 flex items-center gap-2">
            <Target className="h-5 w-5 text-destructive" />
            <h3 className="font-bold text-destructive">{t("تنبيه هام")}</h3>
          </div>
          <p className="text-sm text-destructive/80">{t("يرجى التأكد من الهدف قبل الإرسال. لا تقترب من الهدف وابق في مكان آمن.")}</p>
        </Card>
        <Card className="space-y-4 p-4">
          <div>
            <Label htmlFor="code">{t("رقم البلاغ (اختياري)")}</Label>
            <Input id="code" placeholder="EW-001234" value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" />
            <p className="mt-1 text-xs text-muted-foreground">{t("إن كان لديك رقم بلاغ سابق، أدخله هنا")}</p>
          </div>
          <div>
            <Label htmlFor="type">{t("نوع الهدف")}</Label>
            <Select id="type" value={type} onChange={(e) => setType(e.target.value)}>
              {TARGET_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(x)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>{t("الموقع الحالي")}</Label>
            <LocationField value={loc} onChange={setLoc} />
          </div>
          <div>
            <Label htmlFor="desc">{t("وصف الهدف")}</Label>
            <Textarea id="desc" rows={3} maxLength={500} required placeholder={t("مثال: سيارة كامري بيضاء، لوحة أ ب ج 1234")} value={desc} onChange={(e) => setDesc(e.target.value)} />
          </div>
          <div>
            <Label>{t("إضافة صورة (اختياري)")}</Label>
            <Uploader purpose="sighting" value={photo} onChange={setPhoto} multiple={false} max={1} accept="image/*" hint={t("انقر لالتقاط صورة")} />
          </div>
        </Card>
        <ErrorBox error={error} />
        <Button type="submit" variant="destructive" size="lg" className="w-full font-bold" loading={busy}>
          <Target className="h-5 w-5" />
          {t("تأكيد رصد الهدف")}
        </Button>
      </form>
    </div>
  );
}
