"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { mutate } from "swr";
import { Shield, LogOut, Bell, BellRing, Languages } from "lucide-react";
import { api, beep, enablePush, useMe, type MeResponse } from "@/lib/client";
import { useI18n } from "@/lib/i18n";
import { AUTHORITY_BASE } from "@/lib/portal";
import { Badge, cn } from "../ui";
import { DbSetup, Splash, ThemeToggle, useToast } from "../Providers";

export const PORTAL_LOGIN = `${AUTHORITY_BASE}/login`;

/** Shell of the authority portal (served only on the authority host; see src/proxy.ts). */
export function AuthorityShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Splash />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data } = useMe();
  const isLogin = pathname === PORTAL_LOGIN;

  useEffect(() => {
    if (data?.dbReady && !data.user && !isLogin) router.replace(`${PORTAL_LOGIN}?next=${encodeURIComponent(pathname)}`);
  }, [data, isLogin, pathname, router]);

  if (data && !data.dbReady) return <DbSetup />;
  if (isLogin) return <>{children}</>;
  if (!data?.user) return <Splash />;
  return (
    <div className="min-h-dvh">
      <PortalHeader me={data} />
      <main className="pb-10">{children}</main>
      <StaffWatcher me={data} />
    </div>
  );
}

function PortalHeader({ me }: { me: MeResponse }) {
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const { show } = useToast();
  const user = me.user!;
  const [pushOn, setPushOn] = useState<boolean | null>(null);

  useEffect(() => {
    const has = typeof Notification !== "undefined" && Notification.permission === "granted";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser permission read after hydration
    setPushOn(has);
  }, []);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    await mutate("/api/auth/me");
    router.replace(PORTAL_LOGIN);
  }

  async function turnOnPush() {
    if (!me.vapidPublicKey) return show(t("الإشعارات الفورية غير مفعلة على الخادم بعد"), "error");
    try {
      await enablePush(me.vapidPublicKey);
      setPushOn(true);
      show(t("تم تفعيل الإشعارات الفورية لهذا الجهاز"));
    } catch (e) {
      show((e as Error).message, "error");
    }
  }

  const btn = "flex h-10 w-10 items-center justify-center rounded-md border border-primary/30 bg-primary/10 transition-colors hover:bg-primary/20";
  return (
    <header className="sticky top-0 z-[1000] border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Shield className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-bold leading-tight">{t("بوابة الجهة الأمنية")}</p>
            <p className="truncate text-xs text-muted-foreground">{t("الإنذار المبكر")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden text-end sm:block">
            <p className="text-sm font-semibold leading-tight">{user.name}</p>
            <Badge variant={user.role === "admin" ? "default" : "secondary"} className="mt-0.5 px-1.5 py-0 text-[11px]">
              {t(user.role === "admin" ? "مدير النظام" : "رجل أمن")}
            </Badge>
          </div>
          {pushOn === false && (
            <button className={btn} onClick={turnOnPush} aria-label={t("تفعيل الإشعارات الفورية")} title={t("تفعيل الإشعارات الفورية")}>
              <BellRing className="h-5 w-5" />
            </button>
          )}
          <button
            className={cn(btn, "relative")}
            onClick={() => router.push(`${AUTHORITY_BASE}?tab=notifications`)}
            aria-label={t("الإشعارات")}
            title={t("الإشعارات")}
          >
            <Bell className="h-5 w-5" />
            {(me.unread ?? 0) > 0 && (
              <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-white">
                {me.unread! > 99 ? "99+" : me.unread}
              </span>
            )}
          </button>
          {/* Language and theme stay reachable on tablets and desktops; phones keep the title readable. */}
          <button className={cn(btn, "hidden sm:flex")} onClick={() => setLang(lang === "ar" ? "en" : "ar")} aria-label={t("اللغة")} title={t("اللغة")}>
            <Languages className="h-5 w-5" />
          </button>
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <button className={cn(btn, "border-destructive/40 bg-destructive/10 hover:bg-destructive/20")} onClick={logout} aria-label={t("تسجيل الخروج")} title={t("تسجيل الخروج")}>
            <LogOut className="h-5 w-5 text-destructive" />
          </button>
        </div>
      </div>
    </header>
  );
}

/** Registers the service worker (push on this device) and signals new notifications while the portal is open. */
function StaffWatcher({ me }: { me: MeResponse }) {
  const { show } = useToast();
  const { t } = useI18n();
  const prev = useRef<number | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(async () => {
        if (me.vapidPublicKey && "Notification" in window && Notification.permission === "granted") await enablePush(me.vapidPublicKey).catch(() => {});
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const n = me.unread ?? 0;
    if (prev.current !== null && n > prev.current) {
      beep();
      show(t("لديك إشعار جديد"), "info", `${AUTHORITY_BASE}?tab=notifications`);
    }
    prev.current = n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.unread]);

  return null;
}
