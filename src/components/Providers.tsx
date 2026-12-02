"use client";

import { SWRConfig } from "swr";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Home,
  AlertTriangle,
  Bell,
  User,
  Menu,
  Sun,
  Moon,
  FileText,
  Phone,
  Target,
  Newspaper,
  Shield,
  FolderOpen,
  Settings,
  Info,
  CheckCircle2,
  XCircle,
  Database,
} from "lucide-react";
import { api, beep, enablePush, fetcher, getPosition, getPrefs, setPrefs, useMe, type MeResponse } from "@/lib/client";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { cn, Spinner, Card } from "./ui";

// ---------------- toasts ----------------
type Toast = { id: number; text: string; kind: "success" | "error" | "info"; href?: string };
const ToastCtx = createContext<{ show: (text: string, kind?: Toast["kind"], href?: string) => void }>({ show: () => {} });
export const useToast = () => useContext(ToastCtx);

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const show = useCallback((text: string, kind: Toast["kind"] = "success", href?: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, kind, href }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[2000] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((t) => {
          const Icon = t.kind === "error" ? XCircle : t.kind === "info" ? Bell : CheckCircle2;
          const body = (
            <div
              className={cn(
                "pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-lg border bg-card px-4 py-3 text-sm font-semibold shadow-xl",
                t.kind === "error" && "border-destructive/40",
              )}
            >
              <Icon className={cn("h-5 w-5 shrink-0", t.kind === "error" ? "text-destructive" : "text-primary")} />
              {t.text}
            </div>
          );
          return t.href ? (
            <Link key={t.id} href={t.href} className="w-full max-w-md">
              {body}
            </Link>
          ) : (
            <div key={t.id} className="w-full max-w-md">
              {body}
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------------- app shell ----------------
const PUBLIC = ["/login", "/register", "/about", "/legal/privacy", "/legal/terms", "/legal/faq"];
const NO_NAV = ["/login", "/register"];

/** Shared by both portals: data fetching, language and toasts. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig value={{ fetcher, shouldRetryOnError: false }}>
      <I18nProvider>
        <ToastProvider>{children}</ToastProvider>
      </I18nProvider>
    </SWRConfig>
  );
}

/** The citizen app shell: sign-in gate, background location/notification duties and bottom navigation. */
export function CitizenShell({ children }: { children: React.ReactNode }) {
  return (
    // Dynamic routes resolve the pathname only at request time (cacheComponents), so the shell streams in.
    <Suspense fallback={<Splash />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data } = useMe();
  const isPublic = PUBLIC.includes(pathname);

  useEffect(() => {
    if (data && data.dbReady && !data.user && !isPublic) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [data, isPublic, pathname, router]);

  if (data && !data.dbReady) return <DbSetup />;
  if (!isPublic && !data?.user) return <Splash />;
  return (
    <>
      <div className={cn("min-h-dvh", !NO_NAV.includes(pathname) && "pb-20")}>{children}</div>
      {data?.user && <Watcher me={data} />}
      {!NO_NAV.includes(pathname) && data?.user && <BottomNav />}
    </>
  );
}

export function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <Shield className="h-14 w-14 text-primary" />
      <Spinner />
    </div>
  );
}

export function DbSetup() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <Card className="max-w-md p-6 text-center">
        <Database className="mx-auto mb-3 h-12 w-12 text-warning" />
        <h1 className="mb-2 text-xl font-bold">{t("قاعدة البيانات غير مهيأة")}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("أضف قاعدة بيانات Postgres إلى المشروع من Vercel (Storage ← Create Database ← Neon) ثم أعد النشر. تُنشأ الجداول تلقائيًا عند أول استخدام.")}
        </p>
      </Card>
    </div>
  );
}

/** Background duties while signed in: service worker, location for geofenced alerts, new-notification cues. */
function Watcher({ me }: { me: MeResponse }) {
  const { show } = useToast();
  const { t } = useI18n();
  const prev = useRef<number | null>(null);
  const s = me.user!.settings;

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(async () => {
        if (me.vapidPublicKey && s.pushEnabled !== false && "Notification" in window && Notification.permission === "granted") {
          await enablePush(me.vapidPublicKey).catch(() => {});
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (s.shareLocation === false) return;
    let stopped = false;
    const send = async () => {
      const p = await getPosition();
      if (!p.fallback && !stopped) api("/api/me/location", { body: { lat: p.lat, lng: p.lng } }).catch(() => {});
    };
    send();
    const iv = setInterval(send, 5 * 60 * 1000);
    return () => {
      stopped = true;
      clearInterval(iv);
    };
  }, [s.shareLocation]);

  useEffect(() => {
    const n = me.unread ?? 0;
    if (prev.current !== null && n > prev.current) {
      if (s.sound !== false) beep();
      if (s.vibration !== false) navigator.vibrate?.([200, 100, 200]);
      show(t("لديك إشعار جديد"), "info", "/notifications");
    }
    prev.current = n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.unread]);

  return null;
}

function BottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  const items = [
    { icon: Home, label: "الرئيسية", href: "/" },
    { icon: AlertTriangle, label: "بلاغ جديد", href: "/report" },
    { icon: Bell, label: "التنبيهات", href: "/alerts" },
    { icon: User, label: "حسابي", href: "/profile" },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex h-16 max-w-lg items-center justify-around">
        {items.map(({ icon: Icon, label, href }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn("flex flex-col items-center justify-center gap-1 px-4 py-2 transition-colors", active ? "text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              <Icon className="h-6 w-6" />
              <span className="text-xs font-medium">{t(label)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// ---------------- header actions ----------------
export function ThemeToggle() {
  const { t } = useI18n();
  const [dark, setDark] = useState(true);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only preference read after hydration
  useEffect(() => setDark(getPrefs().dark !== false), []);
  return (
    <button
      onClick={() => setDark(setPrefs({ dark: !dark }).dark !== false)}
      className="flex h-10 w-10 items-center justify-center rounded-md border border-primary/30 bg-primary/10 transition-all hover:scale-105 hover:bg-primary/20"
      aria-label={t("تبديل الوضع")}
    >
      {dark ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
    </button>
  );
}

export function BellLink() {
  const { data } = useMe();
  const { t } = useI18n();
  const n = data?.unread ?? 0;
  return (
    <Link
      href="/notifications"
      className="relative flex h-10 w-10 items-center justify-center rounded-md border border-primary/30 bg-primary/10 transition-all hover:scale-105 hover:bg-primary/20"
      aria-label={t("الإشعارات")}
    >
      <Bell className="h-5 w-5" />
      {n > 0 && (
        <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-white">{n > 99 ? "99+" : n}</span>
      )}
    </Link>
  );
}

export function MainMenu() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const groups = [
    [
      { icon: FileText, label: "متابعة بلاغاتي", href: "/my-reports" },
      { icon: Phone, label: "الاتصال المباشر", href: "/direct-call" },
      { icon: Target, label: "قمت برصد الهدف", href: "/target-spotted", danger: true },
    ],
    [
      { icon: Newspaper, label: "الأخبار", href: "/news" },
      { icon: Shield, label: "بلاغ خاص", href: "/private-report" },
      { icon: FolderOpen, label: "مستنداتي", href: "/documents" },
    ],
    [
      { icon: Bell, label: "الإشعارات", href: "/notifications" },
      { icon: Settings, label: "الإعدادات", href: "/settings" },
      { icon: Info, label: "عن الإنذار المبكر", href: "/about" },
    ],
  ];
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-md border border-primary/30 bg-primary/10 transition-all hover:scale-105 hover:bg-primary/20"
        aria-label={t("القائمة")}
        aria-expanded={open}
      >
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div className="absolute end-0 top-12 z-[1100] w-64 rounded-md border bg-card p-1 shadow-lg">
          <div className="px-2 py-1.5 text-base font-bold text-primary">{t("القائمة الرئيسية")}</div>
          {groups.map((g, i) => (
            <div key={i} className="border-t py-1 first:border-t-0">
              {g.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn("flex items-center gap-3 rounded-sm px-2 py-3 text-base", "danger" in item && item.danger ? "font-semibold hover:bg-destructive/10" : "hover:bg-primary/10")}
                >
                  <item.icon className={cn("h-5 w-5", "danger" in item && item.danger ? "text-destructive" : "text-primary")} />
                  {t(item.label)}
                </Link>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
