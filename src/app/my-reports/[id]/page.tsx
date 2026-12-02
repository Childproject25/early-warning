"use client";

import { useParams } from "next/navigation";
import { FileText, CheckCircle2, Circle, Paperclip, Bell } from "lucide-react";
import { useApi, formatDate } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { REPORT_STATUS_LABEL, type ReportStatus } from "@/lib/constants";
import { Card, PageHeader, StatusBadge, Row, Loading, ErrorBox, cn } from "@/components/ui";

interface Detail {
  report: {
    id: number;
    code: string;
    kind: string;
    type: string;
    description: string | null;
    radius_km: number | null;
    location_label: string | null;
    anonymous: boolean;
    status: ReportStatus;
    created_at: string;
  };
  events: { status: string; note: string | null; created_at: string }[];
  files: { id: string; name: string; mime: string }[];
  alerts: { id: number; status: string; radius_km: number; recipients: number; created_at: string }[];
}

const STEPS: ReportStatus[] = ["review", "processing", "completed"];

export default function MyReportDetail() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const { data, error } = useApi<Detail>(`/api/reports/${id}`, 20_000);
  const r = data?.report;
  const idx = r ? (r.status === "rejected" ? 1 : STEPS.indexOf(r.status)) : 0;
  return (
    <div>
      <PageHeader icon={FileText} title={r ? t(r.type) : t("تفاصيل البلاغ")} subtitle={r ? `${t("رقم البلاغ:")} ${r.code}` : undefined} />
      <div className="mx-auto max-w-lg space-y-4 px-4">
        <ErrorBox error={error} />
        {!data || !r ? (
          !error && <Loading />
        ) : (
          <>
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold">{t("حالة البلاغ")}</h2>
                <StatusBadge s={r.status} />
              </div>
              <ol className="flex items-start justify-between gap-2">
                {STEPS.map((s, i) => {
                  const reached = i <= idx;
                  const label = i === 2 && r.status === "rejected" ? REPORT_STATUS_LABEL.rejected : REPORT_STATUS_LABEL[s];
                  return (
                    <li key={s} className="flex flex-1 flex-col items-center gap-2 text-center">
                      {reached ? <CheckCircle2 className="h-7 w-7 text-primary" /> : <Circle className="h-7 w-7 text-muted-foreground" />}
                      <span className={cn("text-xs", reached ? "font-bold" : "text-muted-foreground")}>{t(label)}</span>
                    </li>
                  );
                })}
              </ol>
            </Card>
            <Card className="space-y-2 p-4">
              <Row label={t("تاريخ الإرسال:")} value={formatDate(r.created_at, lang, true)} />
              {r.location_label && <Row label={t("الموقع:")} value={r.location_label} />}
              {r.radius_km && <Row label={t("نطاق البلاغ:")} value={`${r.radius_km} ${t("كم")}`} />}
              <Row label={t("الهوية:")} value={t(r.anonymous ? "مجهول" : "ظاهرة للجهة المختصة")} />
              {r.description && (
                <div className="rounded-lg bg-secondary/30 p-3">
                  <p className="mb-1 text-xs text-muted-foreground">{t("الوصف:")}</p>
                  <p className="text-sm leading-relaxed">{r.description}</p>
                </div>
              )}
            </Card>
            {data.alerts.length > 0 && (
              <Card className="flex items-start gap-3 border-primary/30 bg-primary/10 p-4">
                <Bell className="mt-0.5 h-5 w-5 text-primary" />
                <p className="text-sm">
                  {t("أطلقت الجهة المختصة تنبيهًا لنطاق {r} كم وصل إلى {n} مستخدم", { r: data.alerts[0].radius_km, n: data.alerts[0].recipients })}
                </p>
              </Card>
            )}
            {data.files.length > 0 && (
              <Card className="p-4">
                <h3 className="mb-2 flex items-center gap-2 font-bold">
                  <Paperclip className="h-4 w-4" />
                  {t("المرفقات")}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {data.files.map((f) =>
                    f.mime.startsWith("image/") ? (
                      <a key={f.id} href={`/api/files/${f.id}`} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/files/${f.id}`} alt={f.name} className="aspect-square w-full rounded-md object-cover" />
                      </a>
                    ) : (
                      <a key={f.id} href={`/api/files/${f.id}`} target="_blank" rel="noreferrer" className="flex aspect-square items-center justify-center rounded-md bg-secondary p-2 text-center text-xs">
                        {f.name}
                      </a>
                    ),
                  )}
                </div>
              </Card>
            )}
            <Card className="p-4">
              <h3 className="mb-3 font-bold">{t("سجل المتابعة")}</h3>
              <ol className="space-y-3 border-s-2 border-primary/30 ps-4">
                {data.events.map((e, i) => (
                  <li key={i}>
                    <p className="text-sm font-semibold">{t(REPORT_STATUS_LABEL[e.status as ReportStatus] ?? e.status)}</p>
                    {e.note && <p className="text-sm text-muted-foreground">{t(e.note)}</p>}
                    <p className="text-xs text-muted-foreground">{formatDate(e.created_at, lang, true)}</p>
                  </li>
                ))}
              </ol>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
