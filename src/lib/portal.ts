/**
 * The app is served as two separate portals from one deployment, chosen by host name:
 *  - citizen:   the public reporting app (any host not listed below)
 *  - authority: the security-authority portal (hosts in AUTHORITY_HOSTS, or whose first
 *               label is "authority" / ends with "-authority", e.g. early-warning-authority.vercel.app)
 * Sessions, logins and routes never cross between the two.
 */
export type Portal = "citizen" | "authority";

export const AUTHORITY_BASE = "/authority";

export function portalForHost(host: string | null | undefined, authorityHosts = process.env.AUTHORITY_HOSTS): Portal {
  const name = (host || "").trim().toLowerCase().split(":")[0];
  const listed = (authorityHosts || "")
    .split(",")
    .map((h) => h.trim().toLowerCase().split(":")[0])
    .filter(Boolean);
  if (listed.includes(name)) return "authority";
  const first = name.split(".")[0];
  return first === "authority" || first.endsWith("-authority") ? "authority" : "citizen";
}
