"use client";

import Link from "next/link";
import { FileText, Clock, Lock } from "lucide-react";
import { useApi, formatDate } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import type { ReportStatus } from "@/lib/constants";
import { Card, PageHeader, StatusBadge, Loading, Empty, Button } from "@/components/ui";

interface Mine {
  id: number;
  code: string;
  kind: string;
  type: string;
  status: ReportStatus;
  created_at: string;
}

export default function MyReports() {
  const { t, lang } = useI18n();
  const { data, isLoading } = useApi<{ reports: Mine[] }>("/api/reports", 30_000);
  return (
    <div>
      <PageHeader icon={FileText} title={t("متابعة بلاغاتي")} subtitle={t("تابع حالة جميع البلاغات التي قمت بإرسالها بكل شفافية")} />
      <div className="mx-auto mt-6 max-w-lg space-y-4 px-4">
        {isLoading && !data ? (
          <Loading />
        ) : !data?.reports.length ? (
          <>
            <Empty icon={FileText} text={t("لم ترسل أي بلاغ بعد")} />
            <Link href="/report">
              <Button className="w-full">{t("إرسال بلاغ جديد")}</Button>
            </Link>
          </>
        ) : (
          data.reports.map((r) => (
            <Link key={r.id} href={`/my-reports/${r.id}`} className="block">
              <Card className="p-4 transition-shadow hover:shadow-lg">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="rounded-lg bg-primary/10 p-2">{r.kind === "private" ? <Lock className="h-5 w-5 text-primary" /> : <FileText className="h-5 w-5 text-primary" />}</div>
                    <div>
                      <h3 className="font-bold">{t(r.type)}</h3>
                      <p className="text-sm text-muted-foreground">
                        {t("رقم البلاغ:")} <span dir="ltr">{r.code}</span>
                      </p>
                    </div>
                  </div>
                  <StatusBadge s={r.status} />
                </div>
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  {formatDate(r.created_at, lang, true)}
                </span>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
