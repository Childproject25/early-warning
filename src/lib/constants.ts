// Shared vocabulary between client and server.

export const REPORT_TYPES = ["مطلوب أمني", "مركبة مسروقة", "شخص مفقود", "شخص مخطوف", "تنبيه عام"] as const;
export const PRIVATE_TYPES = [
  "يوجد ظاهرة إجرامية جديدة",
  "يوجد ترويج مخدرات في هذه المنطقة",
  "اشتباه وجود إرهابيين",
  "حالات سرقة",
  "اقتراح خاص في مجال الجريمة",
] as const;
// Same names as the report types so a sighting maps cleanly onto the original report.
export const TARGET_TYPES = ["مركبة مسروقة", "مطلوب أمني", "شخص مفقود", "شخص مخطوف"] as const;
export const RADIUS_OPTIONS = [1, 3, 5, 10, 20, 50] as const;

export type Priority = "critical" | "high" | "medium" | "low";
export const PRIORITIES: Priority[] = ["critical", "high", "medium", "low"];
export const PRIORITY_LABEL: Record<Priority, string> = {
  critical: "عاجل جدًا",
  high: "عاجل",
  medium: "متوسط",
  low: "منخفض",
};
export const DEFAULT_PRIORITY: Record<string, Priority> = {
  "شخص مخطوف": "critical",
  "مطلوب أمني": "high",
  "شخص مفقود": "high",
  "مركبة مسروقة": "medium",
  "تنبيه عام": "low",
};

export type ReportStatus = "review" | "processing" | "completed" | "rejected";
export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  review: "قيد المراجعة",
  processing: "قيد المعالجة",
  completed: "مكتمل",
  rejected: "غير مؤكد",
};

export const DOC_TYPES: Record<string, { label: string; icon: string }> = {
  national_id: { label: "الهوية الوطنية", icon: "🆔" },
  license: { label: "رخصة القيادة", icon: "🚗" },
  residence: { label: "إثبات السكن", icon: "🏠" },
  other: { label: "مستند آخر", icon: "📄" },
};
export const DOC_STATUS_LABEL: Record<string, string> = {
  pending: "قيد المراجعة",
  approved: "مُعتمد",
  rejected: "مرفوض",
};

export const NEWS_CATEGORIES = [
  { category: "إنجازات", type: "success" },
  { category: "توعية", type: "info" },
  { category: "تحذير", type: "warning" },
] as const;

/** Rules used by the triage engine to group related citizen reports. */
export const CLUSTER_RADIUS_KM = 3;
export const CLUSTER_WINDOW_MIN = 30;
export const MAX_REPORTS_PER_HOUR = 10;
