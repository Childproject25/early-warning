"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera, FileText, Film, MapPin, Mic, X, Crosshair, Loader2, Shield } from "lucide-react";
import { api, compressImage, getPosition, reverseGeocode } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { Button, Card, Modal, cn } from "./ui";
import type { MapProps } from "./LeafletMap";

export const Map = dynamic<MapProps>(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary" />,
});

export interface Uploaded {
  id: string;
  name: string;
  mime: string;
}

export function Uploader({
  purpose,
  value,
  onChange,
  multiple = true,
  max = 4,
  accept = "image/*,application/pdf",
  hint,
}: {
  purpose: string;
  value: Uploaded[];
  onChange: (v: Uploaded[]) => void;
  multiple?: boolean;
  max?: number;
  accept?: string;
  hint?: string;
}) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    setError(null);
    const out = [...value];
    try {
      for (const raw of Array.from(list).slice(0, max - value.length)) {
        const file = await compressImage(raw);
        const fd = new FormData();
        fd.append("file", file);
        fd.append("purpose", purpose);
        const saved = await api<Uploaded>("/api/files", { body: fd });
        out.push(saved);
      }
      onChange(multiple ? out : out.slice(-1));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const icon = (m: string) => (m.startsWith("image/") ? Camera : m.startsWith("video/") ? Film : m.startsWith("audio/") ? Mic : FileText);

  return (
    <div className="space-y-2">
      <input ref={input} type="file" accept={accept} multiple={multiple} className="hidden" onChange={(e) => onFiles(e.target.files)} />
      {value.length < max && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="flex h-24 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed transition-colors hover:bg-secondary/50"
        >
          {busy ? <Loader2 className="h-8 w-8 animate-spin text-primary" /> : <Camera className="h-8 w-8 text-muted-foreground" />}
          <span className="text-sm text-muted-foreground">{busy ? t("جاري الرفع…") : (hint ?? t("اضغط لالتقاط صورة أو رفع ملف"))}</span>
        </button>
      )}
      {value.map((f) => {
        const Icon = icon(f.mime);
        return (
          <div key={f.id} className="flex items-center gap-3 rounded-md bg-secondary p-2 text-sm">
            {f.mime.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/files/${f.id}`} alt="" className="h-10 w-10 rounded object-cover" />
            ) : (
              <Icon className="h-5 w-5 text-primary" />
            )}
            <span className="flex-1 truncate">{f.name}</span>
            <button type="button" onClick={() => onChange(value.filter((x) => x.id !== f.id))} aria-label={t("إزالة")} className="text-muted-foreground hover:text-destructive">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export interface Loc {
  lat: number;
  lng: number;
  label: string | null;
  fallback?: boolean;
}

/** Current location with the option to adjust it on the map. */
export function LocationField({ value, onChange, radiusKm, editable = true }: { value: Loc | null; onChange: (l: Loc) => void; radiusKm?: number; editable?: boolean }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [draft, setDraft] = useState<Loc | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  async function locate(apply = true) {
    setLocating(true);
    const p = await getPosition();
    const label = await reverseGeocode(p.lat, p.lng, lang);
    const loc = { lat: p.lat, lng: p.lng, label, fallback: p.fallback };
    setLocating(false);
    if (apply) onChangeRef.current(loc);
    return loc;
  }

  useEffect(() => {
    // Detect the location once on mount when none was given (async external read).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!value) locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pick(lat: number, lng: number) {
    setDraft({ lat, lng, label: null });
    const label = await reverseGeocode(lat, lng, lang);
    setDraft({ lat, lng, label });
  }

  return (
    <Card className="bg-secondary p-4">
      <div className="flex items-start gap-3">
        <MapPin className="mt-1 h-5 w-5 shrink-0 text-primary" />
        <div className="flex-1">
          <p className="mb-1 font-medium">{t("الموقع الحالي")}</p>
          <p className="text-sm text-muted-foreground">
            {locating
              ? t("يتم تحديد الموقع تلقائيًا...")
              : value
                ? value.label || `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}`
                : t("لم يتم تحديد الموقع")}
          </p>
          {value?.fallback && !locating && <p className="mt-1 text-xs text-warning">{t("تعذر الوصول إلى موقعك؛ حدده على الخريطة")}</p>}
          {editable && (
            <Button
              type="button"
              variant="link"
              className="mt-1"
              onClick={() => {
                setDraft(value);
                setOpen(true);
              }}
            >
              {t("تعديل الموقع")}
            </Button>
          )}
        </div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={t("حدد الموقع على الخريطة")}>
        <p className="mb-3 text-sm text-muted-foreground">{t("اضغط على الخريطة لتحديد موقع البلاغ بدقة")}</p>
        <div className="h-80 overflow-hidden rounded-lg border">
          <Map center={draft ?? value ?? { lat: 24.7136, lng: 46.6753 }} zoom={15} onPick={pick} picked={draft ?? value} pickRadiusKm={radiusKm} />
        </div>
        <p className="mt-3 min-h-5 text-sm">{draft?.label ?? (draft ? `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)}` : "")}</p>
        <div className="mt-3 flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={async () => setDraft(await locate(false))} loading={locating}>
            <Crosshair className="h-4 w-4" />
            {t("موقعي الحالي")}
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={!draft}
            onClick={() => {
              if (draft) onChange(draft);
              setOpen(false);
            }}
          >
            {t("اعتماد الموقع")}
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

export function CharCount({ value, max }: { value: string; max: number }) {
  const { t } = useI18n();
  return <p className={cn("mt-1 text-xs", value.length > max ? "text-destructive" : "text-muted-foreground")}>{t("{n} / {max} حرف", { n: value.length, max })}</p>;
}

export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-primary/20 to-background px-4 py-10">
      <Shield className="mb-3 h-16 w-16 text-primary drop-shadow-lg" />
      <h1 className="text-3xl font-bold">{t("الإنذار المبكر")}</h1>
      <p className="mb-6 mt-1 text-center text-sm text-muted-foreground">{t("تطبيق ذكي للتبليغ الفوري عن المخاطر، يربط بين المجتمع والجهات الأمنية")}</p>
      <Card className="w-full max-w-sm p-6">
        <h2 className="mb-4 text-xl font-bold">{title}</h2>
        {children}
      </Card>
      <Link href="/about" className="mt-6 text-sm text-primary">
        {t("عن الإنذار المبكر")}
      </Link>
    </div>
  );
}

export function nextPath() {
  if (typeof window === "undefined") return "/";
  const n = new URLSearchParams(window.location.search).get("next");
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

