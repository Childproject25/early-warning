import { connection } from "next/server";
import { api } from "@/lib/server/http";
import { getUser, isStaff } from "@/lib/server/auth";
import { one, databaseUrl, DbNotConfiguredError } from "@/lib/server/db";

export const GET = api(async () => {
  await connection(); // env checks below must run per request, never at build time
  const config = {
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null,
    blobConfigured: !!process.env.BLOB_READ_WRITE_TOKEN,
  };
  // Show the setup screen to every visitor (not only signed-in ones) until a database is attached on Vercel.
  if (process.env.VERCEL && !databaseUrl()) return { user: null, dbReady: false, ...config };
  let user;
  try {
    user = await getUser();
  } catch (e) {
    if (e instanceof DbNotConfiguredError) return { user: null, dbReady: false, ...config };
    throw e;
  }
  if (!user) return { user: null, dbReady: true, ...config };
  const unread = await one<{ n: number }>(`select count(*)::int as n from notifications where user_id = $1 and not read`, [user.id]);
  return {
    dbReady: true,
    ...config,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      staff: isStaff(user),
      anonymousDefault: user.anonymous_default,
      settings: user.settings || {},
      reliability: user.reliability,
      lastLocation: user.last_lat != null ? { lat: user.last_lat, lng: user.last_lng } : null,
      createdAt: user.created_at,
    },
    unread: unread?.n ?? 0,
  };
});
