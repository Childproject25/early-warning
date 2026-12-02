import type { Metadata } from "next";
import { AuthorityShell } from "@/components/authority/AuthorityShell";

export const metadata: Metadata = {
  title: "بوابة الجهة الأمنية - الإنذار المبكر",
  description: "استقبال البلاغات وفرزها وإطلاق التنبيهات الجغرافية — للمخوّلين فقط",
  manifest: "/authority.webmanifest",
  robots: { index: false, follow: false },
};

/** The security-authority portal (served only on the authority host; see src/proxy.ts). */
export default function AuthorityLayout({ children }: { children: React.ReactNode }) {
  return <AuthorityShell>{children}</AuthorityShell>;
}
