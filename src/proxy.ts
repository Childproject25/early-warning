import { NextResponse, type NextRequest } from "next/server";
import { AUTHORITY_BASE, portalForHost } from "@/lib/portal";

// API groups that exist only on one portal.
const AUTHORITY_ONLY_API = ["/api/admin", "/api/authority"];
const CITIZEN_ONLY_API = ["/api/auth/register"];

const startsWithAny = (path: string, prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(p + "/"));

function notFound(req: NextRequest, isApi: boolean) {
  if (isApi) return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  // Render the regular not-found page without revealing that the other portal exists.
  return NextResponse.rewrite(new URL("/__not-found", req.url));
}

/** Keeps the citizen app and the authority portal fully separate by host name. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const portal = portalForHost(req.headers.get("host"));
  const isApi = pathname.startsWith("/api/");
  const inPortal = startsWithAny(pathname, [AUTHORITY_BASE]);

  if (portal === "citizen") {
    if (inPortal || startsWithAny(pathname, AUTHORITY_ONLY_API)) return notFound(req, isApi);
    return NextResponse.next();
  }

  // Authority host: only the portal pages and the APIs it uses.
  if (isApi) return startsWithAny(pathname, CITIZEN_ONLY_API) ? notFound(req, true) : NextResponse.next();
  if (!inPortal) return NextResponse.redirect(new URL(AUTHORITY_BASE, req.url));
  return NextResponse.next();
}

export const config = {
  // Everything except build assets and public files (service worker, manifests, icons).
  matcher: ["/((?!_next/|sw\\.js|.*\\.(?:png|jpg|svg|ico|webmanifest|txt|xml)$).*)"],
};
