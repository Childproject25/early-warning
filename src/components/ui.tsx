"use client";

import { useEffect } from "react";
import { X, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { PRIORITY_LABEL, REPORT_STATUS_LABEL, type Priority, type ReportStatus } from "@/lib/constants";

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type BtnVariant = "default" | "destructive" | "outline" | "ghost" | "secondary" | "link";
const BTN: Record<BtnVariant, string> = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  outline: "border border-border bg-background hover:bg-secondary",
  ghost: "hover:bg-secondary",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  link: "text-primary underline-offset-4 hover:underline p-0 h-auto",
};
const SIZE = { sm: "h-9 px-3 text-sm", md: "h-10 px-4", lg: "h-12 px-6 text-base", icon: "h-10 w-10" };

export function Button({
  variant = "default",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: keyof typeof SIZE; loading?: boolean }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-all disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        variant !== "link" && SIZE[size],
        BTN[variant],
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border bg-card text-card-foreground shadow-sm", className)} {...rest} />;
}

type BadgeVariant = "default" | "secondary" | "destructive" | "warning" | "success" | "outline";
const BADGE: Record<BadgeVariant, string> = {
  default: "bg-primary text-primary-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  destructive: "bg-destructive text-destructive-foreground",
  warning: "bg-warning text-white",
  success: "bg-success text-white",
  outline: "border text-foreground",
};
export function Badge({ variant = "default", className, ...rest }: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", BADGE[variant], className)} {...rest} />;
}

export function Switch({ checked, onChange, disabled, id, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; id?: string; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-primary" : "bg-muted-foreground/40",
      )}
    >
      <span
        className={cn(
          "inline-block h-5 w-5 rounded-full bg-background shadow transition-transform",
          checked ? "ltr:translate-x-5 rtl:-translate-x-5" : "ltr:translate-x-0.5 rtl:-translate-x-0.5",
        )}
      />
    </button>
  );
}

export function Label({ className, ...rest }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-2 block text-sm font-bold", className)} {...rest} />;
}
const FIELD = "w-full rounded-md border bg-secondary px-3 py-2 text-base placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary";
export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD, "h-11", className)} {...rest} />;
}
export function Textarea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(FIELD, "min-h-24 resize-none", className)} {...rest} />;
}
export function Select({ className, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(FIELD, "h-11", className)} {...rest} />;
}

export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  tone = "primary",
  wide = false,
  children,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  tone?: "primary" | "destructive";
  /** Align with wide (dashboard) layouts instead of the phone-width column. */
  wide?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("bg-gradient-to-b to-background px-4 pt-8 pb-6", tone === "destructive" ? "from-destructive/20" : "from-primary/20")}>
      <div className={cn("mx-auto", wide ? "max-w-5xl" : "max-w-lg")}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {Icon && <Icon className="h-8 w-8 text-primary" />}
            <h1 className="text-2xl font-bold">{title}</h1>
          </div>
          {children}
        </div>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}

export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto max-w-lg px-4", className)}>{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-6 w-6 animate-spin text-primary", className)} />;
}

export function Loading() {
  return (
    <div className="flex justify-center py-16">
      <Spinner />
    </div>
  );
}

export function Empty({ text, icon: Icon }: { text: string; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <Card className="p-8 text-center">
      {Icon && <Icon className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />}
      <p className="text-muted-foreground">{text}</p>
    </Card>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  return <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{(error as Error).message || String(error)}</p>;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className={cn("max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border bg-card p-5 shadow-2xl sm:rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-secondary" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const PRIORITY_COLOR: Record<Priority, string> = { critical: "#ef4444", high: "#f97316", medium: "#f59e0b", low: "#3b9ad9" };

export function PriorityBadge({ p }: { p: Priority }) {
  const { t } = useI18n();
  const v: BadgeVariant = p === "critical" || p === "high" ? "destructive" : p === "medium" ? "warning" : "secondary";
  return <Badge variant={v}>{t(PRIORITY_LABEL[p] ?? p)}</Badge>;
}

export function StatusBadge({ s }: { s: ReportStatus }) {
  const { t } = useI18n();
  const v: BadgeVariant = s === "completed" ? "success" : s === "processing" ? "warning" : s === "rejected" ? "outline" : "secondary";
  return <Badge variant={v}>{t(REPORT_STATUS_LABEL[s] ?? s)}</Badge>;
}

export function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded bg-secondary/50 p-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-end font-semibold">{value}</span>
    </div>
  );
}
