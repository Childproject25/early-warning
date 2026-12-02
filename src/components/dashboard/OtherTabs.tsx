"use client";

import { useState } from "react";
import { FileText, Bell, Eye, Users, Send, Trash2, MapPin, Activity, CheckCircle2, XCircle } from "lucide-react";
import { api, useApi, timeAgo, formatDate } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { DOC_TYPES, NEWS_CATEGORIES, PRIORITIES, PRIORITY_LABEL, RADIUS_OPTIONS, REPORT_TYPES, type Priority } from "@/lib/constants";
import { Button, Card, Badge, Input, Label, Select, Textarea, Switch, Loading, Empty, PriorityBadge, PRIORITY_COLOR, cn } from "../ui";
import { Map, LocationField, type Loc } from "../fields";
import { useToast } from "../Providers";

function useAction() {
  const { show } = useToast();
  const { t } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  async function run(key: string, fn: () => Promise<unknown>, ok = "تم بنجاح") {
    setBusy(key);
    try {
      await fn();
      show(t(ok));
      return true;
    } catch (e) {
      show((e as Error).message, "error");
      return false;
    } finally {
      setBusy(null);
    }
  }
  return { busy, run };
}

export function OverviewTab({ onOpen }: { onOpen: (id: number) => void }) {
  const { t } = useI18n();
  const { data } = useApi<{ counts: Record<string, number>; daily: { day: string; n: number }[]; types: { type: string; n: number }[] }>("/api/admin/overview", 15_000);
  const { data: rep } = useApi<{ reports: { id: number; code: string; type: string; priority: Priority; created_at: string; location_label: string | null }[] }>(
    "/api/admin/reports?status=review&kind=all",
    15_000,
  );
  if (!data) return <Loading />;
  const c = data.counts;
  const tiles = [
    ["بانتظار المراجعة", c.review, "text-warning"],
    ["قيد المعالجة", c.processing, "text-primary"],
    ["مكتملة", c.completed, "text-success"],
    ["بلاغات آخر 24 ساعة", c.last24h, ""],
    ["تنبيهات نشطة", c.active_alerts, "text-destructive"],
    ["وصول التنبيهات (7 أيام)", c.recipients7d, ""],
    ["المستخدمون", c.users, ""],
    ["مستخدمون بموقع معروف", c.located_users, ""],
  ] as const;
  const max = Math.max(1, ...data.daily.map((d) => d.n));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([l, v, cls]) => (
          <Card key={l} className="p-4">
            <p className="text-xs text-muted-foreground">{t(l)}</p>
            <p className={cn("text-2xl font-bold", cls)}>{v ?? 0}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-4">
          <p className="mb-3 flex items-center gap-2 font-bold">
            <Activity className="h-4 w-4 text-primary" />
            {t("البلاغات خلال 7 أيام")}
          </p>
          <div className="flex h-36 items-end gap-2">
            {data.daily.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs font-semibold">{d.n}</span>
                <div className="w-full rounded-t bg-primary" style={{ height: `${(d.n / max) * 100}px`, minHeight: 2 }} />
                <span className="text-[10px] text-muted-foreground" dir="ltr">
                  {d.day.slice(5)}
                </span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-4">
          <p className="mb-3 font-bold">{t("حسب النوع")}</p>
          {data.types.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("لا توجد بيانات بعد")}</p>
          ) : (
            data.types.map((x) => (
              <div key={x.type} className="mb-2 flex items-center gap-2 text-sm">
                <span className="w-28 shrink-0">{t(x.type)}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full bg-primary" style={{ width: `${(x.n / Math.max(...data.types.map((y) => y.n))) * 100}%` }} />
                </div>
                <span className="w-8 text-end font-semibold">{x.n}</span>
              </div>
            ))
          )}
        </Card>
      </div>
      <Card className="p-4">
        <p className="mb-3 font-bold">{t("أحدث البلاغات بانتظار المراجعة")}</p>
        {!rep?.reports.length ? (
          <p className="text-sm text-muted-foreground">{t("لا توجد بلاغات بانتظار المراجعة")}</p>
        ) : (
          rep.reports.slice(0, 8).map((r) => (
            <button key={r.id} onClick={() => onOpen(r.id)} className="flex w-full items-center justify-between gap-2 border-b py-2 text-start text-sm last:border-0 hover:bg-secondary/40">
              <span>
                <span className="font-semibold">{t(r.type)}</span> <span className="text-muted-foreground">· {r.location_label || r.code}</span>
              </span>
              <PriorityBadge p={r.priority} />
            </button>
          ))
        )}
      </Card>
    </div>
  );
}

interface AlertRow {
  id: number;
  title: string;
  type: string;
  priority: Priority;
  status: string;
  lat: number;
  lng: number;
  location_label: string | null;
  radius_km: number;
  recipients: number;
  sightings: number;
  report_code: string | null;
  created_at: string;
  created_by_name: string | null;
}

export function AlertsTab() {
  const { t, lang } = useI18n();
  const { data, mutate } = useApi<{ alerts: AlertRow[] }>("/api/admin/alerts", 15_000);
  const { busy, run } = useAction();
  const [form, setForm] = useState(false);
  const [f, setF] = useState({ type: "تنبيه عام", title: "", body: "", priority: "medium" as Priority, radiusKm: 5 });
  const [loc, setLoc] = useState<Loc | null>(null);
  const active = (data?.alerts ?? []).filter((a) => a.status === "active");
  return (
    <div className="space-y-4">
      <Button onClick={() => setForm(!form)} variant={form ? "outline" : "default"}>
        <Bell className="h-4 w-4" />
        {t("إطلاق تنبيه يدوي")}
      </Button>
      {form && (
        <Card className="grid gap-3 p-4 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <Label>{t("النوع")}</Label>
              <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
                {REPORT_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {t(x)}
                  </option>
                ))}
              </Select>
            </div>
            <Input placeholder={t("عنوان التنبيه")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            <Textarea placeholder={t("نص التنبيه")} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {t(PRIORITY_LABEL[p])}
                  </option>
                ))}
              </Select>
              <Select value={f.radiusKm} onChange={(e) => setF({ ...f, radiusKm: Number(e.target.value) })}>
                {RADIUS_OPTIONS.map((x) => (
                  <option key={x} value={x}>
                    {x} {t("كم")}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-3">
            <LocationField value={loc} onChange={setLoc} radiusKm={f.radiusKm} />
            <Button
              className="w-full"
              loading={busy === "create"}
              disabled={!loc || !f.title}
              onClick={async () => {
                const ok = await run("create", () => api("/api/admin/alerts", { body: { ...f, lat: loc!.lat, lng: loc!.lng, locationLabel: loc!.label } }), "تم إطلاق التنبيه");
                if (ok) {
                  setForm(false);
                  mutate();
                }
              }}
            >
              <Send className="h-4 w-4" />
              {t("إطلاق التنبيه")}
            </Button>
          </div>
        </Card>
      )}
      {active.length > 0 && (
        <Card className="h-72 overflow-hidden">
          <Map
            center={{ lat: active[0].lat, lng: active[0].lng }}
            zoom={11}
            markers={active.map((a) => ({ id: a.id, lat: a.lat, lng: a.lng, color: PRIORITY_COLOR[a.priority], radiusKm: a.radius_km }))}
            selectedId={active[0].id}
          />
        </Card>
      )}
      {!data ? (
        <Loading />
      ) : data.alerts.length === 0 ? (
        <Empty icon={Bell} text={t("لا توجد تنبيهات بعد")} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.alerts.map((a) => (
            <Card key={a.id} className={cn("p-4", a.status !== "active" && "opacity-70")}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold">{t(a.title)}</h3>
                  <p className="text-xs text-muted-foreground">
                    {a.location_label || "—"} · {timeAgo(a.created_at, lang)}
                  </p>
                </div>
                <PriorityBadge p={a.priority} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="secondary">
                  {a.radius_km} {t("كم")}
                </Badge>
                <Badge variant="secondary">{t("وصل إلى {n}", { n: a.recipients })}</Badge>
                {a.sightings > 0 && <Badge variant="warning">{t("{n} تأكيد رصد", { n: a.sightings })}</Badge>}
                {a.report_code && <span dir="ltr">{a.report_code}</span>}
                <Badge variant={a.status === "active" ? "destructive" : "outline"}>{t(a.status === "active" ? "نشط" : "مغلق")}</Badge>
              </div>
              {a.status === "active" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  loading={busy === `close${a.id}`}
                  onClick={async () => (await run(`close${a.id}`, () => api("/api/admin/alerts", { method: "PATCH", body: { id: a.id, action: "close" } }), "تم إغلاق التنبيه")) && mutate()}
                >
                  {t("إغلاق التنبيه")}
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function SightingsTab({ onOpen }: { onOpen: (id: number) => void }) {
  const { t, lang } = useI18n();
  const { data, mutate } = useApi<{
    sightings: { id: number; report_id: number | null; report_code: string | null; alert_title: string | null; target_type: string; description: string; lat: number; lng: number; location_label: string | null; file_id: string | null; status: string; created_at: string }[];
  }>("/api/admin/sightings", 10_000);
  const { busy, run } = useAction();
  if (!data) return <Loading />;
  if (!data.sightings.length) return <Empty icon={Eye} text={t("لا توجد تأكيدات رصد بعد")} />;
  const set = async (id: number, status: string) => (await run(`${status}${id}`, () => api("/api/admin/sightings", { method: "PATCH", body: { id, status } }))) && mutate();
  return (
    <div className="space-y-4">
      <Card className="h-72 overflow-hidden">
        <Map center={data.sightings[0]} zoom={12} markers={data.sightings.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, color: s.status === "new" ? "#ef4444" : "#888", pulse: s.status === "new" }))} />
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {data.sightings.map((s) => (
          <Card key={s.id} className="p-4">
            <div className="flex gap-3">
              {s.file_id && (
                <a href={`/api/files/${s.file_id}`} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/files/${s.file_id}`} alt="" className="h-20 w-20 rounded-md object-cover" />
                </a>
              )}
              <div className="flex-1">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h3 className="font-bold">{t(s.target_type)}</h3>
                  <Badge variant={s.status === "new" ? "destructive" : s.status === "verified" ? "success" : "outline"}>
                    {t(s.status === "new" ? "جديد" : s.status === "verified" ? "مؤكد" : "مستبعد")}
                  </Badge>
                </div>
                <p className="text-sm">{s.description}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  {s.location_label || `${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`} · {timeAgo(s.created_at, lang)}
                </p>
                {s.report_id && (
                  <Button variant="link" className="text-xs" onClick={() => onOpen(s.report_id!)}>
                    {t("البلاغ المرتبط")} {s.report_code}
                  </Button>
                )}
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <a href={`https://www.google.com/maps?q=${s.lat},${s.lng}`} target="_blank" rel="noreferrer">
                <Button size="sm" variant="outline">
                  <MapPin className="h-4 w-4" />
                  {t("فتح في الخرائط")}
                </Button>
              </a>
              {s.status === "new" && (
                <>
                  <Button size="sm" variant="secondary" className="text-success" loading={busy === `verified${s.id}`} onClick={() => set(s.id, "verified")}>
                    {t("تأكيد")}
                  </Button>
                  <Button size="sm" variant="secondary" className="text-destructive" loading={busy === `dismissed${s.id}`} onClick={() => set(s.id, "dismissed")}>
                    {t("استبعاد")}
                  </Button>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function DocumentsTab() {
  const { t, lang } = useI18n();
  const [status, setStatus] = useState("pending");
  const { data, mutate } = useApi<{
    documents: { id: number; doc_type: string; file_id: string; status: string; note: string | null; created_at: string; user_name: string; user_phone: string; mime: string }[];
  }>(`/api/admin/documents?status=${status}`, 20_000);
  const { busy, run } = useAction();
  const [notes, setNotes] = useState<Record<number, string>>({});
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {["pending", "approved", "rejected", "all"].map((s) => (
          <Button key={s} size="sm" variant={status === s ? "default" : "outline"} onClick={() => setStatus(s)}>
            {t(s === "pending" ? "قيد المراجعة" : s === "approved" ? "مُعتمد" : s === "rejected" ? "مرفوض" : "الكل")}
          </Button>
        ))}
      </div>
      {!data ? (
        <Loading />
      ) : !data.documents.length ? (
        <Empty icon={FileText} text={t("لا توجد مستندات")} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.documents.map((d) => (
            <Card key={d.id} className="space-y-2 p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">
                  {DOC_TYPES[d.doc_type]?.icon} {t(DOC_TYPES[d.doc_type]?.label ?? d.doc_type)}
                </h3>
                <Badge variant={d.status === "approved" ? "success" : d.status === "rejected" ? "destructive" : "secondary"}>
                  {t(d.status === "approved" ? "مُعتمد" : d.status === "rejected" ? "مرفوض" : "قيد المراجعة")}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {d.user_name} · <span dir="ltr">{d.user_phone}</span> · {formatDate(d.created_at, lang)}
              </p>
              <a href={`/api/files/${d.file_id}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary">
                {t("عرض المستند")}
              </a>
              {d.status === "pending" && (
                <>
                  <Input placeholder={t("سبب الرفض (عند الرفض)")} value={notes[d.id] ?? ""} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} />
                  <div className="flex gap-2">
                    <Button size="sm" className="flex-1" loading={busy === `a${d.id}`} onClick={async () => (await run(`a${d.id}`, () => api("/api/admin/documents", { method: "PATCH", body: { id: d.id, status: "approved" } }))) && mutate()}>
                      <CheckCircle2 className="h-4 w-4" />
                      {t("اعتماد")}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="flex-1"
                      loading={busy === `r${d.id}`}
                      onClick={async () => (await run(`r${d.id}`, () => api("/api/admin/documents", { method: "PATCH", body: { id: d.id, status: "rejected", note: notes[d.id] } }))) && mutate()}
                    >
                      <XCircle className="h-4 w-4" />
                      {t("رفض")}
                    </Button>
                  </div>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function NewsTab() {
  const { t, lang } = useI18n();
  const { data, mutate } = useApi<{ news: { id: number; title: string; summary: string; category: string; created_at: string }[] }>("/api/news");
  const { busy, run } = useAction();
  const [f, setF] = useState({ title: "", summary: "", content: "", category: "توعية", notify: false });
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="space-y-3 p-4">
        <p className="font-bold">{t("نشر خبر جديد")}</p>
        <Input placeholder={t("العنوان")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <Input placeholder={t("ملخص قصير")} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} />
        <Textarea placeholder={t("المحتوى الكامل")} className="min-h-32" value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} />
        <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
          {NEWS_CATEGORIES.map((c) => (
            <option key={c.category} value={c.category}>
              {t(c.category)}
            </option>
          ))}
        </Select>
        <label className="flex items-center justify-between text-sm">
          {t("إشعار جميع المستخدمين")}
          <Switch checked={f.notify} onChange={(v) => setF({ ...f, notify: v })} />
        </label>
        <Button
          className="w-full"
          loading={busy === "news"}
          onClick={async () => {
            if (await run("news", () => api("/api/news", { body: f }), "تم نشر الخبر")) {
              setF({ title: "", summary: "", content: "", category: "توعية", notify: false });
              mutate();
            }
          }}
        >
          {t("نشر")}
        </Button>
      </Card>
      <div className="space-y-3">
        {data?.news.map((n) => (
          <Card key={n.id} className="flex items-start justify-between gap-2 p-3">
            <div>
              <p className="font-semibold">{n.title}</p>
              <p className="text-xs text-muted-foreground">
                {t(n.category)} · {timeAgo(n.created_at, lang)}
              </p>
            </div>
            <Button size="icon" variant="ghost" aria-label={t("حذف")} onClick={async () => (await run(`d${n.id}`, () => api(`/api/news?id=${n.id}`, { method: "DELETE" }), "تم الحذف")) && mutate()}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function BroadcastTab() {
  const { t } = useI18n();
  const { busy, run } = useAction();
  const [f, setF] = useState({ title: "", message: "", type: "info" });
  return (
    <Card className="max-w-lg space-y-3 p-4">
      <p className="flex items-center gap-2 font-bold">
        <Send className="h-4 w-4 text-primary" />
        {t("إشعار عام لجميع المستخدمين")}
      </p>
      <Input placeholder={t("العنوان")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <Textarea placeholder={t("نص الإشعار")} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
      <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
        <option value="info">{t("معلومة")}</option>
        <option value="warning">{t("تحذير")}</option>
        <option value="success">{t("إنجاز")}</option>
        <option value="urgent">{t("عاجل")}</option>
      </Select>
      <Button className="w-full" loading={busy === "b"} onClick={async () => (await run("b", () => api("/api/admin/broadcast", { body: f }), "تم إرسال الإشعار")) && setF({ title: "", message: "", type: "info" })}>
        {t("إرسال")}
      </Button>
    </Card>
  );
}

export function UsersTab({ meId }: { meId: number }) {
  const { t, lang } = useI18n();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<"staff" | "citizen">("staff");
  const { data, mutate } = useApi<{ users: { id: number; name: string; phone: string; role: string; reliability: number; reports: number; created_at: string }[] }>(
    `/api/admin/users?q=${encodeURIComponent(q)}`,
  );
  const { busy, run } = useAction();
  const blank = { name: "", phone: "", password: "", role: "officer" };
  const [f, setF] = useState(blank);
  const list = (data?.users ?? []).filter((u) => (group === "staff" ? u.role !== "citizen" : u.role === "citizen"));
  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <p className="flex items-center gap-2 font-bold">
          <Users className="h-4 w-4 text-primary" />
          {t("إضافة حساب للجهة الأمنية")}
        </p>
        <p className="text-xs text-muted-foreground">{t("حسابات الجهة الأمنية تُنشأ هنا فقط، وتدخل من بوابة الجهة الأمنية ولا تعمل في تطبيق المواطن.")}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Input placeholder={t("الاسم الكامل")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Input placeholder="05XXXXXXXX" dir="ltr" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <Input placeholder={t("كلمة مرور مؤقتة (8 أحرف على الأقل)")} dir="ltr" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            <option value="officer">{t("رجل أمن")}</option>
            <option value="admin">{t("مدير النظام")}</option>
          </Select>
        </div>
        <Button
          loading={busy === "create"}
          disabled={!f.name || !f.phone || !f.password}
          onClick={async () => {
            if (await run("create", () => api("/api/admin/users", { body: f }), "تم إنشاء الحساب")) {
              setF(blank);
              setGroup("staff");
              mutate();
            }
          }}
        >
          {t("إنشاء الحساب")}
        </Button>
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={group === "staff" ? "default" : "outline"} onClick={() => setGroup("staff")}>
          {t("حسابات الجهة الأمنية")}
        </Button>
        <Button size="sm" variant={group === "citizen" ? "default" : "outline"} onClick={() => setGroup("citizen")}>
          {t("المواطنون")}
        </Button>
        <Input className="max-w-xs flex-1" placeholder={t("بحث بالاسم أو الجوال")} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!data ? (
        <Loading />
      ) : !list.length ? (
        <Empty icon={Users} text={t("لا توجد حسابات")} />
      ) : (
        <Card className="divide-y">
          {list.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div>
                <p className="font-semibold">{u.name}</p>
                <p className="text-xs text-muted-foreground">
                  <span dir="ltr">{u.phone}</span>
                  {u.role === "citizen" && <> · {t("{n} بلاغ", { n: u.reports })} · {t("موثوقية {n}%", { n: u.reliability })}</>} · {formatDate(u.created_at, lang)}
                </p>
              </div>
              <Select
                value={u.role}
                disabled={u.id === meId}
                className="h-9 w-40"
                onChange={async (e) => (await run(`u${u.id}`, () => api("/api/admin/users", { method: "PATCH", body: { id: u.id, role: e.target.value } }), "تم تحديث الصلاحية")) && mutate()}
              >
                <option value="citizen">{t("مواطن")}</option>
                <option value="officer">{t("رجل أمن")}</option>
                <option value="admin">{t("مدير النظام")}</option>
              </Select>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

export function AuditTab() {
  const { t, lang } = useI18n();
  const { data } = useApi<{ log: { id: number; action: string; entity: string; entity_id: string | null; details: Record<string, unknown>; created_at: string; actor: string | null }[] }>(
    "/api/admin/audit",
    20_000,
  );
  if (!data) return <Loading />;
  return (
    <Card className="divide-y text-sm">
      {data.log.map((l) => (
        <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
          <span>
            <span className="font-semibold">{l.actor ?? t("النظام")}</span> · <code dir="ltr">{l.action}</code> · {l.entity} {l.entity_id ? `#${l.entity_id}` : ""}
          </span>
          <span className="text-xs text-muted-foreground">{formatDate(l.created_at, lang, true)}</span>
        </div>
      ))}
    </Card>
  );
}
