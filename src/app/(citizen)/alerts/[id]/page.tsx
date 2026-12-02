"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Bell, Target, ShieldAlert } from "lucide-react";
import { useApi, timeAgo, formatDate } from "@/lib/client";
import type { AlertItem } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Button, Card, PageHeader, PriorityBadge, Row, Loading, ErrorBox } from "@/components/ui";
import { Map } from "@/components/fields";
import { PRIORITY_COLOR } from "@/components/ui";

export default function AlertDetail() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const { data, error } = useApi<{ alert: AlertItem }>(`/api/alerts/${id}`, 30_000);
  const a = data?.alert;
  return (
    <div>
      <PageHeader icon={Bell} title={a ? t(a.title) : t("التنبيه")} subtitle={a?.location_label || undefined} />
      <div className="mx-auto max-w-lg space-y-4 px-4">
        <ErrorBox error={error} />
        {!a ? (
          !error && <Loading />
        ) : (
          <>
            <Card className="h-64 overflow-hidden">
              <Map
                center={a}
                zoom={a.radius_km >= 20 ? 10 : a.radius_km >= 5 ? 12 : 14}
                selectedId={a.id}
                markers={[{ id: a.id, lat: a.lat, lng: a.lng, color: PRIORITY_COLOR[a.priority], pulse: a.status === "active", radiusKm: a.radius_km }]}
              />
            </Card>
            <Card className="space-y-2 p-4">
              <Row label={t("الحالة:")} value={t(a.status === "active" ? "قيد المتابعة" : "مغلق")} />
              <Row label={t("الأولوية:")} value={<PriorityBadge p={a.priority} />} />
              <Row label={t("الوقت:")} value={`${timeAgo(a.created_at, lang)} · ${formatDate(a.created_at, lang, true)}`} />
              <Row label={t("نطاق التنبيه:")} value={`${a.radius_km} ${t("كم")}`} />
              <Row label={t("المُبلغ:")} value={t(a.reporter)} />
              {a.report_code && <Row label={t("رقم البلاغ:")} value={<span dir="ltr">{a.report_code}</span>} />}
              {a.body && (
                <div className="rounded-lg bg-secondary/30 p-3">
                  <p className="mb-1 text-xs text-muted-foreground">{t("التفاصيل:")}</p>
                  <p className="text-sm leading-relaxed">{a.body}</p>
                </div>
              )}
            </Card>
            <Card className="border-destructive/20 bg-destructive/10 p-4">
              <p className="flex items-center gap-2 font-bold text-destructive">
                <ShieldAlert className="h-5 w-5" />
                {t("تنبيه هام")}
              </p>
              <p className="mt-1 text-sm text-destructive/90">{t("لا تقترب من الهدف وابقَ في مكان آمن. إن رصدته فأبلغ فورًا.")}</p>
            </Card>
            {a.status === "active" && (
              <Link href={`/target-spotted?alert=${a.id}${a.report_code ? `&code=${a.report_code}` : ""}`}>
                <Button variant="destructive" size="lg" className="w-full">
                  <Target className="h-5 w-5" />
                  {t("قمت برصد الهدف")}
                </Button>
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
}
