"use client";

import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { Bell, AlertTriangle, CheckCircle2, Info, CheckCheck } from "lucide-react";
import { api, useApi, timeAgo } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, PageHeader, Loading, Empty, cn } from "@/components/ui";

interface N {
  id: number;
  type: string;
  title: string;
  message: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
}

export default function NotificationsPage() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const { data, isLoading, mutate: reload } = useApi<{ notifications: N[]; unread: number }>("/api/notifications", 15_000);
  const refresh = () => Promise.all([reload(), mutate("/api/auth/me")]);
  const icon = (type: string) =>
    type === "urgent" ? (
      <AlertTriangle className="h-5 w-5 text-destructive" />
    ) : type === "success" ? (
      <CheckCircle2 className="h-5 w-5 text-success" />
    ) : type === "warning" ? (
      <AlertTriangle className="h-5 w-5 text-warning" />
    ) : (
      <Info className="h-5 w-5 text-primary" />
    );

  async function open(n: N) {
    if (!n.read) await api("/api/notifications", { body: { action: "read", id: n.id } }).catch(() => {});
    refresh();
    if (n.link) router.push(n.link);
  }

  return (
    <div>
      <PageHeader icon={Bell} title={t("الإشعارات")} subtitle={t("جميع التنبيهات والإشعارات الخاصة بك")}>
        {!!data?.unread && <Badge variant="destructive">{t("{n} جديد", { n: data.unread })}</Badge>}
      </PageHeader>
      <div className="mx-auto mt-6 max-w-lg space-y-3 px-4">
        {!!data?.unread && (
          <Button variant="ghost" size="sm" onClick={async () => (await api("/api/notifications", { body: { action: "read-all" } }), refresh())}>
            <CheckCheck className="h-4 w-4" />
            {t("تعليم الكل كمقروء")}
          </Button>
        )}
        {isLoading && !data ? (
          <Loading />
        ) : !data?.notifications.length ? (
          <Empty icon={Bell} text={t("لا توجد إشعارات بعد")} />
        ) : (
          data.notifications.map((n) => (
            <Card key={n.id} onClick={() => open(n)} className={cn("cursor-pointer p-4 transition-shadow hover:shadow-md", !n.read && "border-primary/40 bg-primary/5")}>
              <div className="flex gap-3">
                <div className="mt-1">{icon(n.type)}</div>
                <div className="flex-1">
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <h3 className="font-bold">{t(n.title)}</h3>
                    {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                  </div>
                  {n.message && <p className="mb-2 text-sm text-muted-foreground">{t(n.message)}</p>}
                  <span className="text-xs text-muted-foreground">{timeAgo(n.created_at, lang)}</span>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
