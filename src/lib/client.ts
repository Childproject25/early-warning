"use client";

import useSWR from "swr";
import { RIYADH } from "./geo";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  const res = await fetch(url, {
    method: opts.method || (opts.body !== undefined ? "POST" : "GET"),
    headers: opts.body !== undefined && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: isForm ? (opts.body as FormData) : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || "تعذر الاتصال بالخادم", res.status, data.code);
  return data as T;
}

export const fetcher = <T,>(url: string) => api<T>(url);

export interface Me {
  id: number;
  name: string;
  phone: string;
  role: "citizen" | "officer" | "admin";
  staff: boolean;
  anonymousDefault: boolean;
  settings: {
    pushEnabled?: boolean;
    sound?: boolean;
    vibration?: boolean;
    shareLocation?: boolean;
    showNearby?: boolean;
    alertsEnabled?: boolean;
  };
  reliability: number;
  lastLocation: { lat: number; lng: number } | null;
  createdAt: string;
}
export interface MeResponse {
  user: Me | null;
  unread?: number;
  dbReady: boolean;
  vapidPublicKey: string | null;
  blobConfigured: boolean;
}

export function useMe() {
  return useSWR<MeResponse>("/api/auth/me", fetcher, { refreshInterval: 20_000, revalidateOnFocus: true });
}

export function useApi<T>(url: string | null, refreshInterval = 0) {
  return useSWR<T>(url, fetcher, { refreshInterval });
}

// ---------- preferences kept on the device ----------
export interface Prefs {
  dark?: boolean;
  lang?: "ar" | "en";
}
export function getPrefs(): Prefs {
  try {
    return JSON.parse(localStorage.getItem("ew-prefs") || "{}");
  } catch {
    return {};
  }
}
export function setPrefs(patch: Prefs) {
  const next = { ...getPrefs(), ...patch };
  try {
    localStorage.setItem("ew-prefs", JSON.stringify(next));
  } catch {}
  const d = document.documentElement;
  d.classList.toggle("dark", next.dark !== false);
  d.lang = next.lang === "en" ? "en" : "ar";
  d.dir = next.lang === "en" ? "ltr" : "rtl";
  return next;
}

// ---------- location ----------
export interface Position {
  lat: number;
  lng: number;
  accuracy?: number;
  fallback?: boolean;
}

export function getPosition(timeout = 10_000): Promise<Position> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve({ ...RIYADH, fallback: true });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve({ ...RIYADH, fallback: true }),
      { enableHighAccuracy: true, timeout, maximumAge: 60_000 },
    );
  });
}

const geoCache = new Map<string, string>();
/** Street/district name from OpenStreetMap Nominatim (best effort). */
export async function reverseGeocode(lat: number, lng: number, lang = "ar"): Promise<string | null> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)},${lang}`;
  if (geoCache.has(key)) return geoCache.get(key)!;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=${lang}&lat=${lat}&lon=${lng}`,
    );
    if (!res.ok) return null;
    const data = await res.json();
    const a = data.address || {};
    const parts = [a.neighbourhood || a.suburb || a.quarter || a.city_district, a.road, a.city || a.town].filter(Boolean);
    const label = parts.slice(0, 2).join("، ") || data.display_name?.split(",").slice(0, 2).join("،") || null;
    if (label) geoCache.set(key, label);
    return label;
  } catch {
    return null;
  }
}

// ---------- formatting ----------
export function timeAgo(iso: string | Date, lang: "ar" | "en" = "ar"): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  const rtf = new Intl.RelativeTimeFormat(lang === "en" ? "en" : "ar", { numeric: "auto" });
  if (s < 60) return rtf.format(-s, "second");
  if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  if (s < 86400 * 30) return rtf.format(-Math.round(s / 86400), "day");
  return formatDate(d, lang);
}

export function formatDate(iso: string | Date, lang: "ar" | "en" = "ar", withTime = false): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}

export function km(n: number | null | undefined, lang: "ar" | "en" = "ar") {
  if (n == null) return "";
  const v = n < 1 ? `${Math.round(n * 1000)} ${lang === "en" ? "m" : "م"}` : `${n.toFixed(n < 10 ? 1 : 0)} ${lang === "en" ? "km" : "كم"}`;
  return v;
}

/** Downscale large photos on the device so uploads stay under the 4 MB limit. */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1_500_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.55);
  } catch {}
}

export function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function enablePush(vapidPublicKey: string): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return false;
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) }));
  await api("/api/push", { body: sub.toJSON() });
  return true;
}

export async function disablePush() {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api("/api/push", { method: "DELETE", body: { endpoint: sub.endpoint } }).catch(() => {});
    await sub.unsubscribe();
  }
}

export interface AlertItem {
  id: number;
  type: string;
  title: string;
  body: string | null;
  priority: "critical" | "high" | "medium" | "low";
  status: "active" | "closed";
  lat: number;
  lng: number;
  location_label: string | null;
  radius_km: number;
  created_at: string;
  reporter: string;
  distance_km: number | null;
  in_range: boolean | null;
  sightings: number;
  report_code: string | null;
}
