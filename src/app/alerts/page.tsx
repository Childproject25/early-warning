"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MapPin, Clock, Bell, Navigation } from "lucide-react";
import { useApi, getPosition, timeAgo, km, type Position } from "@/lib/client";
import type { AlertItem } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Badge, Card, PageHeader, PriorityBadge, Loading, Empty, cn } from "@/components/ui";

export default function AlertsPage() {
  const { t, lang } = useI18n();
  const [pos, setPos] = useState<Position | null>(null);
  useEffect(() => {
    getPosition().then(setPos);
  }, []);
  const { data, isLoading } = useApi<{ alerts: AlertItem[] }>(`/api/alerts${pos && !pos.fallback ? `?lat=${pos.lat}&lng=${pos.lng}` : ""}`, 20_000);
  const active = (data?.alerts ?? []).filter((a) => a.status === "active");
  const ordered = [...active].sort((a, b) => Number(!!b.in_range) - Number(!!a.in_range));

  return (
    <div>
      <PageHeader title={t("التنبيهات")} subtitle={t("بلاغات نشطة في محيطك")}>
        <Badge variant="destructive" className="px-3 py-1 text-sm">
          {t("{n} نشط", { n: active.length })}
        </Badge>
      </PageHeader>
      <div className="mx-auto max-w-lg px-4">
        <h2 className="mb-3 mt-6 text-lg font-bold">{t("البلاغات النشطة")}</h2>
        {isLoading && !data ? (
          <Loading />
        ) : ordered.length === 0 ? (
          <Empty icon={Bell} text={t("لا توجد تنبيهات حالياً")} />
        ) : (
          <div className="space-y-3">
            {ordered.map((a) => (
              <Link key={a.id} href={`/alerts/${a.id}`} className="block">
                <Card className={cn("p-4 transition-shadow hover:shadow-lg", a.in_range && "border-destructive/50")}>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <h3 className="mb-1 text-lg font-bold">{t(a.title)}</h3>
                      <p className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {a.location_label || t("موقع محدد على الخريطة")}
                      </p>
                    </div>
                    <PriorityBadge p={a.priority} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {timeAgo(a.created_at, lang)}
                    </span>
                    {a.distance_km != null && (
                      <span className="flex items-center gap-1">
                        <Navigation className="h-3 w-3" />
                        {km(a.distance_km, lang)}
                      </span>
                    )}
                    {a.in_range && <Badge variant="destructive">{t("أنت داخل النطاق")}</Badge>}
                    <span className="font-semibold text-primary">{t("عرض التفاصيل")}</span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
