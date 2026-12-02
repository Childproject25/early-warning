import { z } from "zod";
import { api, body } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { notifyStaff } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";

const schema = z.object({
  mode: z.enum(["audio", "video"]),
  offer: z.string().min(20).max(20000),
  lat: z.number().optional().nullable(),
  lng: z.number().optional().nullable(),
});

/** A citizen starts an in-app call; the WebRTC offer waits for an officer to answer. */
export const POST = api(async (req) => {
  const user = await requireUser();
  const input = schema.parse(await body(req));
  await q(`update calls set status = 'cancelled', ended_at = now() where caller_id = $1 and status = 'ringing'`, [user.id]);
  const [row] = await q<{ id: number }>(
    `insert into calls (caller_id, mode, offer, lat, lng) values ($1, $2, $3, $4, $5) returning id`,
    [user.id, input.mode, input.offer, input.lat ?? null, input.lng ?? null],
  );
  await notifyStaff({
    type: "urgent",
    title: input.mode === "video" ? "مكالمة فيديو واردة" : "مكالمة صوتية واردة",
    message: user.name,
    link: "/dashboard?tab=calls",
  });
  await audit(user.id, "call.start", "call", row.id, { mode: input.mode });
  return { id: row.id };
});
