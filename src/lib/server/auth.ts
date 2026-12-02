import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { createHash } from "crypto";
import { one, databaseUrl } from "./db";
import { HttpError } from "./http";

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

export async function createSession(userId: number) {
  const token = await new SignJWT({ uid: userId })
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
  let uid: number;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    uid = Number(payload.uid);
    if (!uid) return null;
  } catch {
    return null;
  }
  return one<SessionUser & Record<string, never>>(
    `select id, name, phone, role, anonymous_default, settings, reliability, last_lat, last_lng, created_at
       from users where id = $1`,
    [uid],
  );
}

export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getUser();
  if (!user) throw new HttpError(401, "يجب تسجيل الدخول أولًا");
  if (roles && !roles.includes(user.role)) throw new HttpError(403, "لا تملك صلاحية تنفيذ هذا الإجراء");
  return user;
}

export const isStaff = (u: Pick<SessionUser, "role"> | null) => !!u && (u.role === "officer" || u.role === "admin");
