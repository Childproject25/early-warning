"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shield, AlertTriangle, MapPin, Plus, Minus, X, LocateFixed } from "lucide-react";
import { useApi, getPosition, timeAgo, type Position, type AlertItem } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { RIYADH } from "@/lib/geo";
import { Button, Card, Row, PriorityBadge, PRIORITY_COLOR } from "@/components/ui";
import { Map } from "@/components/fields";
import { ThemeToggle, MainMenu, BellLink } from "@/components/Providers";

export default function Home() {
  const { t, lang } = useI18n();
  const [pos, setPos] = useState<Position | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [details, setDetails] = useState(false);
  const [zoom, setZoom] = useState(12);
  useEffect(() => {
    getPosition().then(setPos);
  }, []);
  const { data } = useApi<{ alerts: AlertItem[] }>(`/api/alerts${pos && !pos.fallback ? `?lat=${pos.lat}&lng=${pos.lng}` : ""}`, 20_000);
  const alerts = data?.alerts ?? [];
  const active = alerts.filter((a) => a.status === "active");
  const urgent = active.filter((a) => a.priority === "critical" || a.priority === "high").length;
  const medium = active.length - urgent;
  const s = alerts.find((a) => a.id === sel);
  const center = s ? { lat: s.lat, lng: s.lng } : pos && !pos.fallback ? pos : RIYADH;

  return (
    <div>
      <div className="bg-gradient-to-b from-primary/20 to-background px-4 pt-8 pb-6">
        <div className="mx-auto max-w-lg">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="h-12 w-12 text-primary drop-shadow-lg" />
              <h1 className="text-3xl font-bold">{t("الإنذار المبكر")}</h1>
            </div>
            <div className="flex items-center gap-2">
              <BellLink />
              <ThemeToggle />
              <MainMenu />
            </div>
          </div>
          <p className="text-center text-sm text-muted-foreground">{t("تطبيق ذكي للتبليغ الفوري عن المخاطر، يربط بين المجتمع والجهات الأمنية")}</p>
        </div>
      </div>

      <div className="mx-auto -mt-4 max-w-lg px-4">
        <Link href="/report">
          <Button variant="destructive" size="lg" className="h-16 w-full text-xl font-bold shadow-lg shadow-destructive/50 hover:scale-[1.02]">
            <AlertTriangle className="h-6 w-6" />
            {t("تم رصد الهدف في موقعي")}
          </Button>
        </Link>
      </div>

      <div className="mx-auto mt-6 max-w-lg px-4">
        <Card className="bg-card/50 p-4 backdrop-blur">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <MapPin className="h-5 w-5 text-primary" />
              {t("خريطة البلاغات - الرياض")}
            </h2>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" />
              {t("مباشر")}
            </span>
          </div>
          <div className="relative h-96 overflow-hidden rounded-lg border-2 border-primary/20">
            <Map
              center={center}
              zoom={zoom}
              user={pos && !pos.fallback ? pos : null}
              selectedId={sel}
              onSelect={(id) => {
                setSel(Number(id));
                setDetails(false);
              }}
              markers={alerts.map((a) => ({
                id: a.id,
                lat: a.lat,
                lng: a.lng,
                color: a.status === "active" ? PRIORITY_COLOR[a.priority] : "#3b9ad9",
                pulse: a.status === "active" && (a.priority === "critical" || a.priority === "high"),
                radiusKm: a.radius_km,
                title: a.title,
              }))}
            />
            <div className="absolute top-3 start-3 z-[500] flex flex-col gap-1">
              <button onClick={() => setZoom((z) => Math.min(z + 1, 18))} className="flex h-8 w-8 items-center justify-center rounded border border-primary/20 bg-background/90" aria-label="+">
                <Plus className="h-4 w-4" />
              </button>
              <button onClick={() => setZoom((z) => Math.max(z - 1, 9))} className="flex h-8 w-8 items-center justify-center rounded border border-primary/20 bg-background/90" aria-label="-">
                <Minus className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  setSel(null);
                  getPosition().then(setPos);
                }}
                className="flex h-8 w-8 items-center justify-center rounded border border-primary/20 bg-background/90"
                aria-label={t("موقعي الحالي")}
              >
                <LocateFixed className="h-4 w-4" />
              </button>
            </div>
            <div className="absolute bottom-3 end-3 z-[500] rounded-lg border border-primary/20 bg-background/90 px-3 py-2 backdrop-blur">
              <div className="mb-1 text-xs text-muted-foreground">{t("البلاغات النشطة")}</div>
              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-destructive" />
                  {t("{n} عاجل", { n: urgent })}
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-warning" />
                  {t("{n} متوسط", { n: medium })}
                </span>
              </div>
            </div>
            {s && (
              <div className="absolute inset-x-3 top-1/2 z-[600] mx-auto max-h-[85%] max-w-sm -translate-y-1/2 overflow-y-auto rounded-lg border-2 border-primary bg-card p-4 shadow-2xl">
                <button onClick={() => setSel(null)} className="absolute top-2 end-2 text-muted-foreground" aria-label={t("إغلاق")}>
                  <X className="h-4 w-4" />
                </button>
                <h3 className="mb-1 pe-6 text-lg font-bold text-primary">{t(s.title)}</h3>
                <p className="mb-3 text-sm text-muted-foreground">{s.location_label || t("موقع محدد على الخريطة")}</p>
                {details ? (
                  <div className="space-y-2">
                    <Row label={t("الوقت:")} value={timeAgo(s.created_at, lang)} />
                    <Row label={t("المُبلغ:")} value={t(s.reporter)} />
                    <Row label={t("الحالة:")} value={t(s.status === "active" ? "قيد المتابعة" : "مغلق")} />
                    <Row label={t("الأولوية:")} value={<PriorityBadge p={s.priority} />} />
                    {s.distance_km != null && <Row label={t("المسافة:")} value={`${s.distance_km.toFixed(1)} ${t("كم")}`} />}
                    {s.body && (
                      <div className="mt-3 rounded-lg bg-secondary/30 p-3">
                        <p className="mb-1 text-xs text-muted-foreground">{t("التفاصيل:")}</p>
                        <p className="text-sm leading-relaxed">{s.body}</p>
                      </div>
                    )}
                    <div className="mt-4 flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => setDetails(false)}>
                        {t("رجوع")}
                      </Button>
                      <Link href={`/alerts/${s.id}`} className="flex-1">
                        <Button size="sm" className="w-full">
                          {t("متابعة البلاغ")}
                        </Button>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <Button size="sm" className="w-full" onClick={() => setDetails(true)}>
                    {t("عرض التفاصيل")}
                  </Button>
                )}
              </div>
            )}
          </div>
          {data && active.length === 0 && <p className="mt-3 text-center text-sm text-muted-foreground">{t("لا توجد بلاغات نشطة حاليًا في محيطك")}</p>}
        </Card>
      </div>

      <div className="mx-auto mt-8 max-w-lg px-4">
        <Card className="border-primary/20 bg-primary/10 p-6 text-center">
          <p className="text-lg font-bold text-primary">&quot;{t("شارك الأمان… بلّغ بثقة")}&quot;</p>
        </Card>
      </div>
    </div>
  );
}
