"use client";

import Link from "next/link";
import { useState } from "react";
import { Newspaper, Award, AlertOctagon, Info, CheckCircle2, Plus } from "lucide-react";
import { useApi, useMe, timeAgo } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, PageHeader, Loading, Empty, cn } from "@/components/ui";

interface News {
  id: number;
  title: string;
  summary: string;
  content: string;
  category: string;
  type: "success" | "warning" | "info";
  created_at: string;
}

export default function NewsPage() {
  const { t, lang } = useI18n();
  const { data: me } = useMe();
  const { data, isLoading } = useApi<{ news: News[] }>("/api/news", 60_000);
  const [open, setOpen] = useState<number | null>(null);
  const style = {
    success: { border: "border-s-4 border-s-success", icon: Award, badge: "default" as const },
    warning: { border: "border-s-4 border-s-warning", icon: AlertOctagon, badge: "destructive" as const },
    info: { border: "border-s-4 border-s-primary", icon: Info, badge: "secondary" as const },
  };
  return (
    <div>
      <PageHeader icon={Newspaper} title={t("الأخبار")} subtitle={t("آخر الأخبار والتحديثات من النظام الأمني")}>
        {me?.user?.staff && (
          <Link href="/dashboard?tab=news">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              {t("خبر جديد")}
            </Button>
          </Link>
        )}
      </PageHeader>
      <div className="mx-auto mt-6 max-w-lg space-y-4 px-4">
        {isLoading && !data ? (
          <Loading />
        ) : !data?.news.length ? (
          <Empty icon={Newspaper} text={t("لا توجد أخبار بعد")} />
        ) : (
          data.news.map((n) => {
            const st = style[n.type] ?? style.info;
            const expanded = open === n.id;
            return (
              <Card key={n.id} className={cn("cursor-pointer p-4 transition-all hover:shadow-lg", st.border)} onClick={() => setOpen(expanded ? null : n.id)}>
                <div className="flex gap-3">
                  <st.icon className="mt-1 h-6 w-6 shrink-0 text-primary" />
                  <div className="flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <h3 className="font-bold">{n.title}</h3>
                      <Badge variant={st.badge}>{t(n.category)}</Badge>
                    </div>
                    <p className="mb-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{expanded ? n.content : n.summary}</p>
                    <span className="text-xs text-muted-foreground">{timeAgo(n.created_at, lang)}</span>
                    {expanded && n.type === "success" && (
                      <div className="mt-3 flex items-center gap-2 border-t pt-3 text-success">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="text-xs font-medium">{t("تم الحل بنجاح")}</span>
                      </div>
                    )}
                  </div>
                </div>
                {expanded && <div className="mt-3 text-center text-xs text-muted-foreground">{t("اضغط مرة أخرى لإخفاء التفاصيل")}</div>}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
