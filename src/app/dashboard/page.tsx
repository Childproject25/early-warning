"use client";

import { useEffect, useState } from "react";
import { LayoutDashboard, ShieldOff } from "lucide-react";
import { useMe, useApi } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Card, PageHeader, Badge, cn } from "@/components/ui";
import { ReportsTab } from "@/components/dashboard/ReportsTab";
import { OverviewTab, AlertsTab, SightingsTab, DocumentsTab, NewsTab, UsersTab, AuditTab, BroadcastTab } from "@/components/dashboard/OtherTabs";
import { CallsTab } from "@/components/dashboard/CallsTab";

type Tab = "overview" | "reports" | "private" | "alerts" | "sightings" | "calls" | "documents" | "news" | "broadcast" | "users" | "audit";

export default function DashboardPage() {
  const { t } = useI18n();
  const { data } = useMe();
  const me = data?.user;
  const [tab, setTab] = useState<Tab>("overview");
  const [openReport, setOpenReport] = useState<number | null>(null);
  const { data: ov } = useApi<{ counts: Record<string, number> }>(me?.staff ? "/api/admin/overview" : null, 15_000);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const tb = sp.get("tab") as Tab | null;
    const rep = Number(sp.get("report"));
    if (rep) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- deep link from a notification, read after hydration
      setOpenReport(rep);
      setTab("reports");
    } else if (tb) setTab(tb);
  }, []);

  if (!me) return null;
  if (!me.staff)
    return (
      <div className="flex min-h-[70dvh] items-center justify-center px-4">
        <Card className="max-w-sm p-6 text-center">
          <ShieldOff className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p>{t("هذه الصفحة مخصصة للجهة الأمنية")}</p>
        </Card>
      </div>
    );

  const c = ov?.counts ?? {};
  const tabs: { id: Tab; label: string; badge?: number; admin?: boolean }[] = [
    { id: "overview", label: "نظرة عامة" },
    { id: "reports", label: "البلاغات", badge: c.review },
    { id: "private", label: "البلاغات الخاصة" },
    { id: "alerts", label: "التنبيهات", badge: c.active_alerts },
    { id: "sightings", label: "تأكيدات الرصد", badge: c.new_sightings },
    { id: "calls", label: "المكالمات", badge: c.ringing_calls },
    { id: "documents", label: "المستندات", badge: c.pending_documents },
    { id: "news", label: "الأخبار" },
    { id: "broadcast", label: "إشعار عام" },
    { id: "users", label: "المستخدمون", admin: true },
    { id: "audit", label: "سجل التدقيق", admin: true },
  ];

  return (
    <div>
      <PageHeader wide icon={LayoutDashboard} title={t("لوحة الجهة الأمنية")} subtitle={t("استقبال البلاغات وفرزها وإطلاق التنبيهات الجغرافية")} />
      <div className="mx-auto max-w-5xl px-4">
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          {tabs
            .filter((x) => !x.admin || me.role === "admin")
            .map((x) => (
              <button
                key={x.id}
                onClick={() => setTab(x.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                  tab === x.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
                )}
              >
                {t(x.label)}
                {!!x.badge && (
                  <Badge variant={x.id === "calls" ? "destructive" : "secondary"} className="px-1.5 py-0">
                    {x.badge}
                  </Badge>
                )}
              </button>
            ))}
        </div>
        {tab === "overview" && <OverviewTab onOpen={(id) => (setOpenReport(id), setTab("reports"))} />}
        {tab === "reports" && <ReportsTab kind="standard" openId={openReport} onOpenChange={setOpenReport} />}
        {tab === "private" && <ReportsTab kind="private" openId={openReport} onOpenChange={setOpenReport} />}
        {tab === "alerts" && <AlertsTab />}
        {tab === "sightings" && <SightingsTab onOpen={(id) => (setOpenReport(id), setTab("reports"))} />}
        {tab === "calls" && <CallsTab />}
        {tab === "documents" && <DocumentsTab />}
        {tab === "news" && <NewsTab />}
        {tab === "broadcast" && <BroadcastTab />}
        {tab === "users" && <UsersTab meId={me.id} />}
        {tab === "audit" && <AuditTab />}
      </div>
    </div>
  );
}
