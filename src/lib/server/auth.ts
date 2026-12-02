import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { createHash } from "crypto";
import { one, databaseUrl } from "./db";
import { HttpError } from "./http";
import { portalForHost, type Portal } from "@/lib/portal";

export const SESSION_COOKIE = "ew_session";
const MAX_AGE = 60 * 60 * 24 * 30;

export type Role = "citizen" | "officer" | "admin";
export interface SessionUser {
  id: number;
  name: string;
  phone: string;
  role: Role;
  anonymous_default: boolean;
  settings: Record<string, unknown>;
  reliability: number;
  last_lat: number | null;
  last_lng: number | null;
  created_at: string;
}

function secretKey(): Uint8Array {
  let secret = process.env.SESSION_SECRET;
  if (!secret) {
    // Stable fallback so sessions survive restarts even if SESSION_SECRET was not set:
    // derived from the (secret) database URL. Local development uses a fixed dev value.
    const url = databaseUrl();
    secret = url
      ? createHash("sha256").update(`ew-session:${url}`).digest("hex")
      : "early-warning-local-development-secret";
  }
  return new TextEncoder().encode(secret);
}

/** Which portal (citizen app or authority portal) this request was made to, from its host name. */
export async function currentPortal(): Promise<Portal> {
  return portalForHost((await headers()).get("host"));
}

/** Citizens use only the citizen app; officers and admins use only the authority portal. */
export const roleFitsPortal = (role: Role, portal: Portal) => (portal === "authority" ? role !== "citizen" : role === "citizen");

export async function createSession(userId: number, portal: Portal) {
  const token = await new SignJWT({ uid: userId, p: portal })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const portal = await currentPortal();
  let uid: number;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    uid = Number(payload.uid);
    // A session only works on the portal it was issued for.
    if (!uid || (payload.p ?? "citizen") !== portal) return null;
  } catch {
    return null;
  }
  const user = await one<SessionUser & Record<string, never>>(
    `select id, name, phone, role, anonymous_default, settings, reliability, last_lat, last_lng, created_at
       from users where id = $1`,
    [uid],
  );
  // A role change takes effect immediately: e.g. a citizen promoted to officer is signed out of the citizen app.
  return user && roleFitsPortal(user.role, portal) ? user : null;
}

export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getUser();
  if (!user) throw new HttpError(401, "يجب تسجيل الدخول أولًا");
  if (roles && !roles.includes(user.role)) throw new HttpError(403, "لا تملك صلاحية تنفيذ هذا الإجراء");
  return user;
}

export const isStaff = (u: Pick<SessionUser, "role"> | null) => !!u && (u.role === "officer" || u.role === "admin");
