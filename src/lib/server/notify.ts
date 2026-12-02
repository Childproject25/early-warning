import webpush from "web-push";
import { after } from "next/server";
import { q } from "./db";

export type NoteType = "urgent" | "success" | "info" | "warning";
export interface Note {
  type: NoteType;
  title: string;
  message?: string;
  link?: string;
}

let vapidReady: boolean | null = null;
function pushReady(): boolean {
  if (vapidReady !== null) return vapidReady;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (pub && priv) {
    try {
      webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:support@earlywarning.sa", pub, priv);
      vapidReady = true;
    } catch (e) {
      console.error("[push] invalid VAPID keys", e);
      vapidReady = false;
    }
  } else vapidReady = false;
  return vapidReady;
}

export const intArray = (ids: number[]) => `{${ids.map((n) => Math.trunc(n)).join(",")}}`;

/** Store in-app notifications and deliver Web Push (after the response is sent). */
export async function notifyUsers(userIds: number[], note: Note): Promise<number> {
  const ids = [...new Set(userIds.filter((n) => Number.isInteger(n) && n > 0))];
  if (!ids.length) return 0;
  await q(
    `insert into notifications (user_id, type, title, message, link)
     select u, $2, $3, $4, $5 from unnest($1::int[]) as u`,
    [intArray(ids), note.type, note.title, note.message ?? null, note.link ?? null],
  );
  if (pushReady()) {
    after(() => sendPush(ids, note).catch((e) => console.error("[push]", e)));
  }
  return ids.length;
}

async function sendPush(ids: number[], note: Note) {
  const subs = await q<{ id: number; endpoint: string; p256dh: string; auth: string; settings: Record<string, unknown> }>(
    `select s.id, s.endpoint, s.p256dh, s.auth, u.settings
       from push_subscriptions s join users u on u.id = s.user_id
      where s.user_id = any($1::int[])`,
    [intArray(ids)],
  );
  const dead: number[] = [];
  await Promise.allSettled(
    subs.map(async (s) => {
      if (s.settings?.pushEnabled === false) return;
      const payload = JSON.stringify({
        title: note.title,
        body: note.message || "",
        url: note.link || "/notifications",
        tag: note.type === "urgent" ? `ew-urgent-${Date.now()}` : undefined,
        urgent: note.type === "urgent",
        silent: s.settings?.sound === false,
        vibrate: s.settings?.vibration === false ? undefined : [200, 100, 200],
      });
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 60 * 60,
          urgency: note.type === "urgent" ? "high" : "normal",
        });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.id);
      }
    }),
  );
  if (dead.length) await q(`delete from push_subscriptions where id = any($1::int[])`, [intArray(dead)]);
}

export async function notifyStaff(note: Note) {
  const staff = await q<{ id: number }>(`select id from users where role in ('officer','admin')`);
  return notifyUsers(
    staff.map((s) => s.id),
    note,
  );
}
