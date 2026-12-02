import { q } from "./db";

/** Append-only audit trail of every action taken on reports, alerts, users and documents. */
export async function audit(
  actorId: number | null,
  action: string,
  entity: string,
  entityId: string | number | null,
  details: Record<string, unknown> = {},
) {
  try {
    await q(
      `insert into audit_log (actor_id, action, entity, entity_id, details) values ($1, $2, $3, $4, $5::jsonb)`,
      [actorId, action, entity, entityId == null ? null : String(entityId), JSON.stringify(details)],
    );
  } catch (e) {
    console.error("[audit]", e);
  }
}
