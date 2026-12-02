import { pool, Queryable } from '../db/pool';

/** Write one row to audit_logs. Never pass passwords or tokens in details. */
export async function logAudit(
  userId: number | null,
  action: string,
  entityType: string | null,
  entityId: number | null,
  details: Record<string, unknown> | null = null,
  db: Queryable = pool,
): Promise<void> {
  await db.query(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, action, entityType, entityId, details ? JSON.stringify(details) : null],
  );
}
