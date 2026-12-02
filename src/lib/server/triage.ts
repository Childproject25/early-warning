import { q, one } from "./db";
import { sqlDistance } from "../geo";
import { CLUSTER_RADIUS_KM, CLUSTER_WINDOW_MIN } from "../constants";

/**
 * Group a new report with earlier reports of the same type made within
 * CLUSTER_RADIUS_KM and CLUSTER_WINDOW_MIN minutes (rule adapted from Alameri et al., 2022).
 * The cluster id is the id of the earliest report in the group.
 */
export async function assignCluster(reportId: number, type: string, lat: number | null, lng: number | null): Promise<number> {
  let clusterId = reportId;
  if (lat != null && lng != null) {
    const row = await one<{ cid: number }>(
      `select coalesce(cluster_id, id) as cid from reports
        where id <> $1 and kind = 'standard' and type = $2 and lat is not null
          and created_at > now() - ($5::int * interval '1 minute')
          and ${sqlDistance("$3::float8", "$4::float8")} <= $6::float8
        order by created_at asc limit 1`,
      [reportId, type, lat, lng, CLUSTER_WINDOW_MIN, CLUSTER_RADIUS_KM],
    );
    if (row?.cid) clusterId = Number(row.cid);
  }
  await q(`update reports set cluster_id = $1 where id = $2`, [clusterId, reportId]);
  return clusterId;
}

/** Confidence score 0–100 shown to officers to help prioritise review. */
export function confidenceScore(input: {
  reliability: number | null;
  clusterSize: number;
  mediaCount: number;
  confirmations: number;
  hasLocation: boolean;
}): number {
  const reliability = input.reliability ?? 50;
  let score = reliability * 0.45;
  score += Math.min(Math.max(input.clusterSize - 1, 0), 4) * 9;
  score += input.mediaCount > 0 ? 12 : 0;
  score += Math.min(input.confirmations, 5) * 5;
  score += input.hasLocation ? 6 : 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/** Adjust a reporter's reliability after an officer decision. */
export async function adjustReliability(userId: number | null, delta: number) {
  if (!userId) return;
  await q(`update users set reliability = greatest(0, least(100, reliability + $2)) where id = $1`, [userId, delta]);
}
