"use client";

import { useState } from "react";
import { mutate as globalMutate } from "swr";
import { MapPin, Clock, Paperclip, Layers, Eye, Lock, Send, CheckCircle2, XCircle, Loader } from "lucide-react";
import { api, useApi, timeAgo, formatDate } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { PRIORITIES, PRIORITY_LABEL, RADIUS_OPTIONS, REPORT_STATUS_LABEL, type Priority, type ReportStatus } from "@/lib/constants";
import { Button, Card, Badge, Modal, Row, Select, Textarea, Input, Label, Loading, Empty, PriorityBadge, StatusBadge, PRIORITY_COLOR, cn } from "../ui";
import { Map } from "../fields";
import { useToast } from "../Providers";

interface R {
  id: number;
  code: string;
  kind: string;
  type: string;
  description: string | null;
  status: ReportStatus;
  priority: Priority;
  lat: number | null;
  lng: number | null;
  location_label: string | null;
  radius_km: number | null;
  anonymous: boolean;
  confirmations: number;
  created_at: string;
  reporter_name: string | null;
  reliability: number | null;
  media: number;
  cluster_size: number;
  confidence: number;
}

export function Confidence({ v }: { v: number }) {
  const { t } = useI18n();
  const color = v >= 70 ? "bg-success" : v >= 45 ? "bg-warning" : "bg-destructive";
  return (
    <div className="flex items-center gap-2 text-xs" title={t("درجة الثقة")}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-secondary">
        <div className={cn("h-full", color)} style={{ width: `${v}%` }} />
      </div>
      <span className="font-semibold">{v}%</span>
    </div>
  );
}

export function ReportsTab({ kind, openId, onOpenChange }: { kind: "standard" | "private"; openId: number | null; onOpenChange: (id: number | null) => void }) {
  const { t, lang } = useI18n();
  const [status, setStatus] = useState<string>("review");
  const { data, isLoading, mutate } = useApi<{ reports: R[] }>(`/api/admin/reports?status=${status}&kind=${kind}`, 10_000);
  const list = data?.reports ?? [];
  const located = list.filter((r) => r.lat != null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {["review", "processing", "completed", "rejected", "all"].map((s) => (
          <Button key={s} size="sm" variant={status === s ? "default" : "outline"} onClick={() => setStatus(s)}>
            {t(s === "all" ? "الكل" : REPORT_STATUS_LABEL[s as ReportStatus])}
          </Button>
        ))}
      </div>
      {kind === "standard" && located.length > 0 && (
        <Card className="h-72 overflow-hidden">
          <Map
            center={{ lat: located[0].lat!, lng: located[0].lng! }}
            zoom={11}
            onSelect={(id) => onOpenChange(Number(id))}
            markers={located.map((r) => ({ id: r.id, lat: r.lat!, lng: r.lng!, color: PRIORITY_COLOR[r.priority], pulse: r.status === "review" && r.priority !== "low", title: `${r.code} ${r.type}` }))}
          />
        </Card>
      )}
      {isLoading && !data ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty text={t("لا توجد بلاغات في هذه الحالة")} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((r) => (
            <Card key={r.id} className="cursor-pointer p-4 transition-shadow hover:shadow-lg" onClick={() => onOpenChange(r.id)}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 font-bold">
                    {r.kind === "private" && <Lock className="h-4 w-4 text-primary" />}
                    {t(r.type)}
                  </h3>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    {r.code}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <PriorityBadge p={r.priority} />
                  <StatusBadge s={r.status} />
                </div>
              </div>
              {r.location_label && (
                <p className="mb-2 flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  {r.location_label}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {timeAgo(r.created_at, lang)}
                </span>
                {r.media > 0 && (
                  <span className="flex items-center gap-1">
                    <Paperclip className="h-3 w-3" />
                    {r.media}
                  </span>
                )}
                {r.cluster_size > 1 && (
                  <Badge variant="warning">
                    <Layers className="h-3 w-3" />
                    {t("{n} بلاغات متقاربة", { n: r.cluster_size })}
                  </Badge>
                )}
                {r.confirmations > 0 && (
                  <Badge variant="secondary">
                    <Eye className="h-3 w-3" />
                    {t("{n} تأكيد رصد", { n: r.confirmations })}
                  </Badge>
                )}
                <Confidence v={r.confidence} />
              </div>
            </Card>
          ))}
        </div>
      )}
      {openId && (
        <ReportDetail
          id={openId}
          onClose={() => onOpenChange(null)}
          onChanged={() => {
            mutate();
            globalMutate("/api/admin/overview");
          }}
        />
      )}
    </div>
  );
}

interface Detail {
  report: R & { officer_note: string | null; reporter_phone: string | null };
  files: { id: string; name: string; mime: string }[];
  events: { status: string; note: string | null; public: boolean; created_at: string; actor: string | null }[];
  cluster: { id: number; code: string; status: ReportStatus; location_label: string | null; created_at: string }[];
  sightings: { id: number; target_type: string; description: string; location_label: string | null; file_id: string | null; created_at: string }[];
  alerts: { id: number; status: string; radius_km: number; recipients: number; created_at: string }[];
}

function ReportDetail({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { t, lang } = useI18n();
  const { show } = useToast();
  const { data, mutate } = useApi<Detail>(`/api/admin/reports/${id}`, 15_000);
  const [radius, setRadius] = useState<number>(5);
  const [prio, setPrio] = useState<Priority | "">("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [cascade, setCascade] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const r = data?.report;

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(action);
    try {
      const res = await api<{ alert?: { recipients: number }; closed?: number }>(`/api/admin/reports/${id}`, { method: "PATCH", body: { action, ...extra } });
      if (res.alert) show(t("تم إطلاق التنبيه ووصل إلى {n} مستخدم", { n: res.alert.recipients }));
      else show(t("تم تحديث البلاغ"));
      setNote("");
      await mutate();
      onChanged();
    } catch (e) {
      show((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal open onClose={onClose} title={r ? `${t(r.type)} · ${r.code}` : t("تفاصيل البلاغ")} wide>
      {!r || !data ? (
        <Loading />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <PriorityBadge p={r.priority} />
              <StatusBadge s={r.status} />
              {r.kind === "private" && <Badge variant="outline">{t("بلاغ خاص")}</Badge>}
              <Confidence v={r.confidence} />
            </div>
            <Row label={t("الوقت:")} value={formatDate(r.created_at, lang, true)} />
            <Row label={t("المُبلغ:")} value={r.reporter_name ? `${r.reporter_name}${r.reporter_phone ? ` · ${r.reporter_phone}` : ""}` : t("مواطن مجهول")} />
            <Row label={t("موثوقية المبلّغ:")} value={`${r.reliability ?? 50}%`} />
            {r.radius_km && <Row label={t("النطاق المقترح:")} value={`${r.radius_km} ${t("كم")}`} />}
            {r.location_label && <Row label={t("الموقع:")} value={r.location_label} />}
            {r.description && <p className="rounded-lg bg-secondary/40 p-3 text-sm leading-relaxed whitespace-pre-line">{r.description}</p>}
            {r.lat != null && (
              <div className="h-48 overflow-hidden rounded-lg border">
                <Map center={{ lat: r.lat, lng: r.lng! }} zoom={14} picked={{ lat: r.lat, lng: r.lng! }} pickRadiusKm={radius} />
              </div>
            )}
            {data.files.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {data.files.map((f) => (
                  <a key={f.id} href={`/api/files/${f.id}`} target="_blank" rel="noreferrer" className="block">
                    {f.mime.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/files/${f.id}`} alt={f.name} className="aspect-square w-full rounded-md object-cover" />
                    ) : (
                      <span className="flex aspect-square items-center justify-center rounded-md bg-secondary p-2 text-center text-xs">{f.name}</span>
                    )}
                  </a>
                ))}
              </div>
            )}
            {data.cluster.length > 0 && (
              <div className="rounded-lg border border-warning/40 p-3">
                <p className="mb-2 flex items-center gap-1 text-sm font-bold">
                  <Layers className="h-4 w-4 text-warning" />
                  {t("بلاغات متقاربة (3 كم / 30 دقيقة)")}
                </p>
                {data.cluster.map((c) => (
                  <p key={c.id} className="text-xs text-muted-foreground">
                    <span dir="ltr">{c.code}</span> · {t(REPORT_STATUS_LABEL[c.status])} · {timeAgo(c.created_at, lang)}
                  </p>
                ))}
              </div>
            )}
            {data.sightings.length > 0 && (
              <div className="rounded-lg border p-3">
                <p className="mb-2 text-sm font-bold">{t("تأكيدات الرصد")}</p>
                {data.sightings.map((s) => (
                  <p key={s.id} className="text-xs text-muted-foreground">
                    {timeAgo(s.created_at, lang)} · {s.location_label || "—"} · {s.description}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {r.status !== "completed" && r.status !== "rejected" && (
              <>
                {r.kind === "standard" && r.lat != null && (
                  <Card className="space-y-3 border-primary/40 p-4">
                    <p className="flex items-center gap-2 font-bold">
                      <Send className="h-4 w-4 text-primary" />
                      {t("اعتماد وإطلاق تنبيه للمجتمع")}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label>{t("نطاق التنبيه")}</Label>
                        <Select value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                          {RADIUS_OPTIONS.map((x) => (
                            <option key={x} value={x}>
                              {x} {t("كم")}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div>
                        <Label>{t("الأولوية")}</Label>
                        <Select value={prio || r.priority} onChange={(e) => setPrio(e.target.value as Priority)}>
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {t(PRIORITY_LABEL[p])}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <Input placeholder={t("عنوان التنبيه (اختياري)")} value={title} onChange={(e) => setTitle(e.target.value)} />
                    <Button className="w-full" loading={busy === "approve"} onClick={() => act("approve", { radiusKm: radius, priority: prio || r.priority, title: title || undefined, note: note || undefined })}>
                      {t("اعتماد وإطلاق التنبيه")}
                    </Button>
                  </Card>
                )}
                <Card className="space-y-3 p-4">
                  <Label>{t("ملاحظة (تظهر للمبلّغ عند تغيير الحالة)")}</Label>
                  <Textarea value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20" />
                  <div className="grid grid-cols-2 gap-2">
                    {r.status === "review" && (
                      <Button variant="secondary" loading={busy === "process"} onClick={() => act("process", { note: note || undefined })}>
                        <Loader className="h-4 w-4" />
                        {t("قيد المعالجة")}
                      </Button>
                    )}
                    <Button variant="secondary" className="text-success" loading={busy === "complete"} onClick={() => act("complete", { note: note || undefined, cascade })}>
                      <CheckCircle2 className="h-4 w-4" />
                      {t("إغلاق (تم الحل)")}
                    </Button>
                    <Button variant="secondary" className="text-destructive" loading={busy === "reject"} onClick={() => act("reject", { note })}>
                      <XCircle className="h-4 w-4" />
                      {t("غير مؤكد")}
                    </Button>
                  </div>
                  {data.cluster.length > 0 && (
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={cascade} onChange={(e) => setCascade(e.target.checked)} />
                      {t("إغلاق البلاغات المتقاربة معه")}
                    </label>
                  )}
                  <Button variant="ghost" size="sm" disabled={!note} loading={busy === "note"} onClick={() => act("note", { note })}>
                    {t("حفظ كملاحظة داخلية فقط")}
                  </Button>
                </Card>
              </>
            )}
            {data.alerts.length > 0 && (
              <Card className="p-3 text-sm">
                {data.alerts.map((a) => (
                  <p key={a.id}>
                    {t("تنبيه #{id}: {r} كم · وصل إلى {n} · {s}", { id: a.id, r: a.radius_km, n: a.recipients, s: t(a.status === "active" ? "نشط" : "مغلق") })}
                  </p>
                ))}
              </Card>
            )}
            <Card className="p-4">
              <p className="mb-2 font-bold">{t("السجل")}</p>
              <ol className="space-y-2 border-s-2 border-primary/30 ps-3">
                {data.events.map((e, i) => (
                  <li key={i} className="text-sm">
                    <span className="font-semibold">{t(REPORT_STATUS_LABEL[e.status as ReportStatus] ?? (e.status === "note" ? "ملاحظة داخلية" : e.status === "sighting" ? "تأكيد رصد" : e.status))}</span>
                    {!e.public && <Badge variant="outline" className="ms-2">{t("داخلي")}</Badge>}
                    {e.note && <p className="text-muted-foreground">{e.note}</p>}
                    <p className="text-xs text-muted-foreground">
                      {formatDate(e.created_at, lang, true)}
                      {e.actor ? ` · ${e.actor}` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        </div>
      )}
    </Modal>
  );
}
