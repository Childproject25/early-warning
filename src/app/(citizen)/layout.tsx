import { CitizenShell } from "@/components/Providers";

/** The public citizen app (served on the citizen host; see src/proxy.ts). */
export default function CitizenLayout({ children }: { children: React.ReactNode }) {
  return <CitizenShell>{children}</CitizenShell>;
}
