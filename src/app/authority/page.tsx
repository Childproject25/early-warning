"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { mutate as globalMutate } from "swr";
import {
  LayoutDashboard,
  FileWarning,
  Lock,
  Bell,
  Eye,
  Phone,
  FolderCheck,
  Newspaper,
  Megaphone,
  Users,
  ScrollText,
  Inbox,
  CheckCheck,
} from "lucide-react";
import Link from "next/link";
import { api, useMe, useApi, timeAgo } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, Empty, Loading, cn } from "@/components/ui";
import { ReportsTab } from "@/components/dashboard/ReportsTab";
import { OverviewTab, AlertsTab, SightingsTab, DocumentsTab, NewsTab, UsersTab, AuditTab, BroadcastTab } from "@/components/dashboard/OtherTabs";
import { CallsTab } from "@/components/dashboard/CallsTab";

const TABS = [
  { id: "overview", label: "نظرة عامة", icon: LayoutDashboard },
  { id: "reports", label: "البلاغات", icon: FileWarning, count: "review" },
  { id: "private", label: "البلاغات الخاصة", icon: Lock },
  { id: "alerts", label: "التنبيهات", icon: Bell, count: "active_alerts" },
  { id: "sightings", label: "تأكيدات الرصد", icon: Eye, count: "new_sightings" },
  { id: "calls", label: "المكالمات", icon: Phone, count: "ringing_calls", urgent: true },
  { id: "documents", label: "المستندات", icon: FolderCheck, count: "pending_documents" },
  { id: "news", label: "الأخبار", icon: Newspaper },
  { id: "broadcast", label: "إشعار عام", icon: Megaphone },
  { id: "notifications", label: "إشعاراتي", icon: Inbox },
  { id: "users", label: "المستخدمون", icon: Users, admin: true },
  { id: "audit", label: "سجل التدقيق", icon: ScrollText, admin: true },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** The authority portal's workspace. Tab and opened report live in the URL so notifications can deep-link. */
export default function AuthorityHome() {
  const { t } = useI18n();
  const { data } = useMe();
  const me = data?.user;
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const openReport = Number(sp.get("report")) || null;
  const requested = sp.get("tab") as Tab | null;
  const tabs = TABS.filter((x) => !("admin" in x) || me?.role === "admin");
  const tab: Tab = openReport && !requested ? "reports" : tabs.some((x) => x.id === requested) ? requested! : "overview";
  const { data: ov } = useApi<{ counts: Record<string, number> }>(me?.staff ? "/api/admin/overview" : null, 15_000);

  const go = useCallback(
    (next: Tab, report?: number | null) => {
      const q = new URLSearchParams({ tab: next });
      if (report) q.set("report", String(report));
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [pathname, router],
  );

  if (!me?.staff) return null;
  const c = ov?.counts ?? {};
  const current = tabs.find((x) => x.id === tab)!;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-4 md:flex-row md:gap-6 md:pt-6">
      <nav className="-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 pb-1 md:sticky md:top-20 md:mx-0 md:w-56 md:flex-col md:self-start md:overflow-visible md:px-0" aria-label={t("أقسام البوابة")}>
        {tabs.map((x) => {
          const n = "count" in x ? c[x.count] : 0;
          return (
            <button
              key={x.id}
              onClick={() => go(x.id)}
              aria-current={tab === x.id ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors md:w-full",
                tab === x.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
              )}
            >
              <x.icon className="h-4 w-4 shrink-0" />
              <span className="md:flex-1 md:text-start">{t(x.label)}</span>
              {!!n && (
                <Badge variant={"urgent" in x ? "destructive" : "secondary"} className="px-1.5 py-0">
                  {n}
                </Badge>
              )}
            </button>
          );
        })}
      </nav>

      <section className="min-w-0 flex-1">
        <h1 className="mb-4 flex items-center gap-2 text-xl font-bold">
          <current.icon className="h-5 w-5 text-primary" />
          {t(current.label)}
        </h1>
        {tab === "overview" && <OverviewTab onOpen={(id) => go("reports", id)} />}
        {tab === "reports" && <ReportsTab kind="standard" openId={openReport} onOpenChange={(id) => go("reports", id)} />}
        {tab === "private" && <ReportsTab kind="private" openId={openReport} onOpenChange={(id) => go("private", id)} />}
        {tab === "alerts" && <AlertsTab />}
        {tab === "sightings" && <SightingsTab onOpen={(id) => go("reports", id)} />}
        {tab === "calls" && <CallsTab />}
        {tab === "documents" && <DocumentsTab />}
        {tab === "news" && <NewsTab />}
        {tab === "broadcast" && <BroadcastTab />}
        {tab === "notifications" && <NotificationsTab />}
        {tab === "users" && <UsersTab meId={me.id} />}
        {tab === "audit" && <AuditTab />}
      </section>
    </div>
  );
}

interface Note {
  id: number;
  type: string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  created_at: string;
}

/** The signed-in staff member's own notifications (new reports, sightings, calls, documents). */
function NotificationsTab() {
  const { t, lang } = useI18n();
  const { data, mutate } = useApi<{ notifications: Note[]; unread: number }>("/api/notifications", 15_000);
  const markAll = async () => {
    await api("/api/notifications", { body: { action: "read-all" } });
    await Promise.all([mutate(), globalMutate("/api/auth/me")]);
  };
  const open = (n: Note) => {
    if (!n.read) api("/api/notifications", { body: { action: "read", id: n.id } }).then(() => globalMutate("/api/auth/me"));
  };
  if (!data) return <Loading />;
  if (!data.notifications.length) return <Empty icon={Inbox} text={t("لا توجد إشعارات بعد")} />;
  return (
    <div className="space-y-3">
      {data.unread > 0 && (
        <Button variant="outline" size="sm" onClick={markAll}>
          <CheckCheck className="h-4 w-4" />
          {t("تعليم الكل كمقروء")}
        </Button>
      )}
      <Card className="divide-y">
        {data.notifications.map((n) => {
          const body = (
            <div className={cn("flex items-start gap-3 p-4", !n.read && "bg-primary/5")}>
              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read ? "bg-transparent" : n.type === "urgent" ? "bg-destructive" : "bg-primary")} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{n.title}</p>
                {n.message && <p className="text-sm text-muted-foreground">{n.message}</p>}
                <p className="mt-1 text-xs text-muted-foreground">{timeAgo(n.created_at, lang)}</p>
              </div>
            </div>
          );
          return n.link ? (
            <Link key={n.id} href={n.link} onClick={() => open(n)} className="block hover:bg-secondary/40">
              {body}
            </Link>
          ) : (
            <button key={n.id} onClick={() => open(n)} className="block w-full text-start hover:bg-secondary/40">
              {body}
            </button>
          );
        })}
      </Card>
    </div>
  );
}
