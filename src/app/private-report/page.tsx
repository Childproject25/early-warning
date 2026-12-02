"use client";

import { useState } from "react";
import { Shield, Lock, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { PRIVATE_TYPES } from "@/lib/constants";
import { Button, Card, Label, Select, Switch, Textarea, PageHeader, ErrorBox } from "@/components/ui";
import { Uploader, LocationField, CharCount, type Uploaded, type Loc } from "@/components/fields";

export default function PrivateReportPage() {
  const { t } = useI18n();
  const [type, setType] = useState<string>(PRIVATE_TYPES[0]);
  const [desc, setDesc] = useState("");
  const [files, setFiles] = useState<Uploaded[]>([]);
  const [withLoc, setWithLoc] = useState(false);
  const [loc, setLoc] = useState<Loc | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (desc.trim().length < 10) return setError(new Error(t("يرجى كتابة وصف أطول للبلاغ")));
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ code: string }>("/api/private-reports", {
        body: { type, description: desc, fileIds: files.map((f) => f.id), ...(withLoc && loc ? { lat: loc.lat, lng: loc.lng, locationLabel: loc.label } : {}) },
      });
      setDone(res.code);
      setDesc("");
      setFiles([]);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader icon={Shield} title={t("بلاغ خاص")} subtitle={t("أرسل بلاغًا خاصًا بكل شفافية عن ظواهر تتعلق بالجرائم")} />
      <form onSubmit={submit} className="mx-auto mt-6 max-w-lg space-y-4 px-4">
        <Card className="border-primary/20 bg-primary/10 p-6">
          <div className="mb-2 flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" />
            <h3 className="font-bold text-primary">{t("سرية تامة")}</h3>
          </div>
          <p className="text-sm text-primary/80">{t("جميع البلاغات الخاصة محمية ولا تظهر على الخريطة، ولن يتم الكشف عن هويتك لرجال الأمن.")}</p>
        </Card>
        {done && (
          <Card className="flex items-center gap-3 border-success/30 bg-success/10 p-4">
            <CheckCircle2 className="h-6 w-6 text-success" />
            <p className="text-sm font-semibold">
              {t("تم إرسال البلاغ الخاص بنجاح")} · <span dir="ltr">{done}</span>
            </p>
          </Card>
        )}
        <Card className="space-y-4 p-4">
          <div>
            <Label htmlFor="type">{t("نوع البلاغ")}</Label>
            <Select id="type" value={type} onChange={(e) => setType(e.target.value)}>
              {PRIVATE_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(x)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="desc">{t("وصف البلاغ بالتفصيل")}</Label>
            <Textarea id="desc" rows={8} maxLength={1000} placeholder={t("اكتب هنا وصفًا تفصيليًا للبلاغ... يمكنك الكتابة بكل شفافية وثقة")} value={desc} onChange={(e) => setDesc(e.target.value)} />
            <CharCount value={desc} max={1000} />
          </div>
          <div>
            <Label>{t("إضافة دليل (اختياري)")}</Label>
            <Uploader purpose="private" value={files} onChange={setFiles} max={4} accept="image/*,application/pdf,video/*,audio/*" hint={t("صورة، مستند، أو فيديو")} />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-secondary p-3">
            <p className="font-medium">{t("إرفاق موقعي الحالي")}</p>
            <Switch checked={withLoc} onChange={setWithLoc} label={t("إرفاق موقعي الحالي")} />
          </div>
          {withLoc && <LocationField value={loc} onChange={setLoc} />}
          <Card className="bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">💡 {t("نصيحة: كلما كانت التفاصيل أكثر دقة، كلما كانت الاستجابة أسرع")}</p>
          </Card>
        </Card>
        <ErrorBox error={error} />
        <Button type="submit" size="lg" className="w-full font-bold" loading={busy}>
          <Shield className="h-5 w-5" />
          {t("إرسال البلاغ الخاص")}
        </Button>
      </form>
    </div>
  );
}
