"use client";

import { useState } from "react";
import { FolderOpen, Upload, CheckCircle2, Clock, AlertCircle, Eye } from "lucide-react";
import { api, compressImage, useApi } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { DOC_TYPES } from "@/lib/constants";
import { Badge, Button, Card, PageHeader, Loading } from "@/components/ui";
import { useToast } from "@/components/Providers";

interface Doc {
  id: number;
  doc_type: string;
  file_id: string | null;
  status: "pending" | "approved" | "rejected";
  note: string | null;
}

function StatusChip({ s }: { s?: Doc["status"] }) {
  const { t } = useI18n();
  if (s === "approved")
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3" />
        {t("مُعتمد")}
      </Badge>
    );
  if (s === "pending")
    return (
      <Badge variant="secondary">
        <Clock className="h-3 w-3" />
        {t("قيد المراجعة")}
      </Badge>
    );
  return (
    <Badge variant="destructive">
      <AlertCircle className="h-3 w-3" />
      {t(s === "rejected" ? "مرفوض" : "مطلوب")}
    </Badge>
  );
}

export default function DocumentsPage() {
  const { t } = useI18n();
  const { show } = useToast();
  const { data, isLoading, mutate } = useApi<{ documents: Doc[] }>("/api/documents");
  const [input, setInput] = useState<HTMLInputElement | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  function pick(docType: string) {
    setTarget(docType);
    input?.click();
  }
  async function upload(list: FileList | null) {
    const raw = list?.[0];
    if (!raw || !target) return;
    setBusy(target);
    try {
      const fd = new FormData();
      fd.append("file", await compressImage(raw, 2200, 0.88));
      fd.append("purpose", "document");
      const f = await api<{ id: string }>("/api/files", { body: fd });
      await api("/api/documents", { body: { docType: target, fileId: f.id } });
      await mutate();
      show(t("تم رفع المستند وهو قيد المراجعة"));
    } catch (e) {
      show((e as Error).message, "error");
    } finally {
      setBusy(null);
      if (input) input.value = "";
    }
  }
  const byType = (k: string) => data?.documents.find((d) => d.doc_type === k);

  return (
    <div>
      <PageHeader icon={FolderOpen} title={t("مستنداتي")} subtitle={t("التحقق من بيانات المستخدم والمستندات الرسمية")} />
      <input ref={setInput} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => upload(e.target.files)} />
      <div className="mx-auto mt-6 max-w-lg space-y-4 px-4">
        <Card className="border-primary/20 bg-primary/10 p-4">
          <p className="text-center text-sm">🔒 {t("جميع مستنداتك محمية ولا يطّلع عليها إلا المختصون")}</p>
        </Card>
        {isLoading && !data ? (
          <Loading />
        ) : (
          Object.entries(DOC_TYPES).map(([k, v]) => {
            const d = byType(k);
            if (k === "other" && !d) return null;
            return (
              <Card key={k} className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="text-3xl">{v.icon}</div>
                    <div className="space-y-1">
                      <h3 className="font-bold">{t(v.label)}</h3>
                      <StatusChip s={d?.status} />
                      {d?.status === "rejected" && d.note && <p className="text-xs text-destructive">{d.note}</p>}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {d?.file_id && (
                      <a href={`/api/files/${d.file_id}`} target="_blank" rel="noreferrer">
                        <Button size="icon" variant="ghost" aria-label={t("عرض")}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </a>
                    )}
                    {d?.status !== "approved" && d?.status !== "pending" && (
                      <Button size="sm" onClick={() => pick(k)} loading={busy === k}>
                        <Upload className="h-4 w-4" />
                        {t("رفع")}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
        <Card className="cursor-pointer border-dashed p-6 transition-colors hover:bg-muted/50" onClick={() => pick("other")}>
          <div className="text-center">
            <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <h3 className="mb-1 font-bold">{t("إضافة مستند جديد")}</h3>
            <p className="text-sm text-muted-foreground">{busy === "other" ? t("جاري الرفع…") : t("انقر لرفع مستند إضافي")}</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
