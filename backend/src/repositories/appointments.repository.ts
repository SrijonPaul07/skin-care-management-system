import { PoolClient } from 'pg';
import { query, queryOne } from '../db/pool';
import { likePattern } from './products.repository';

const APPOINTMENT_COLUMNS = `
  a.id, a.user_id, u.full_name AS user_name, u.email AS user_email,
         a.appointment_date, to_char(a.appointment_time, 'HH24:MI') AS appointment_time,
         a.reason, a.notes, a.status, a.created_at, a.updated_at`;
const FROM_APPOINTMENTS = `
  FROM appointments a
  JOIN users u ON u.id = a.user_id`;

export interface AppointmentFilters {
  userId: number | null; // null = every user (admin)
  status: string | null;
  from: string | null;
  to: string | null;
  search: string | null;
  limit: number;
  offset: number;
}

export function list(f: AppointmentFilters) {
  return query(
    `SELECT ${APPOINTMENT_COLUMNS}, COUNT(*) OVER () AS total_count ${FROM_APPOINTMENTS}
     WHERE ($1::bigint IS NULL OR a.user_id = $1)
       AND ($2::text IS NULL OR a.status = $2)
       AND ($3::date IS NULL OR a.appointment_date >= $3)
       AND ($4::date IS NULL OR a.appointment_date <= $4)
       AND ($5::text IS NULL OR u.full_name ILIKE $5 OR u.email ILIKE $5)
     ORDER BY (a.appointment_date >= CURRENT_DATE) DESC,
              CASE WHEN a.appointment_date >= CURRENT_DATE THEN a.appointment_date END ASC,
              a.appointment_date DESC, a.appointment_time
     LIMIT $6 OFFSET $7`,
    [f.userId, f.status, f.from, f.to, likePattern(f.search), f.limit, f.offset],
  );
}

export function findById(id: number) {
  return queryOne(`SELECT ${APPOINTMENT_COLUMNS} ${FROM_APPOINTMENTS} WHERE a.id = $1`, [id]);
}

/**
 * Free slots on a date: every 30-minute slot from 09:00 to 16:30
 * (generate_series) minus the slots already held by a non-cancelled booking.
 */
export function availableSlots(date: string) {
  return query<{ slot: string }>(
    `SELECT to_char(s.slot, 'HH24:MI') AS slot
     FROM generate_series(TIMESTAMP '2000-01-01 09:00', TIMESTAMP '2000-01-01 16:30', INTERVAL '30 minutes') AS g(ts)
     CROSS JOIN LATERAL (SELECT g.ts::time AS slot) s
     WHERE NOT EXISTS (
             SELECT 1 FROM appointments a
             WHERE a.appointment_date = $1::date
               AND a.appointment_time = s.slot
               AND a.status <> 'CANCELLED')
       AND ($1::date + s.slot) > LOCALTIMESTAMP
     ORDER BY s.slot`,
    [date],
  );
}

export function create(userId: number, d: { date: string; time: string; reason: string; notes: string | null }) {
  return queryOne<{ id: number }>(
    `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason, notes)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [userId, d.date, d.time, d.reason, d.notes],
  );
}

export function updateRequest(
  id: number,
  userId: number,
  d: { date: string; time: string; reason: string; notes: string | null },
) {
  return queryOne<{ id: number }>(
    `UPDATE appointments
     SET appointment_date = $3, appointment_time = $4, reason = $5, notes = $6
     WHERE id = $1 AND user_id = $2 AND status = 'REQUESTED'
     RETURNING id`,
    [id, userId, d.date, d.time, d.reason, d.notes],
  );
}

/** Read and lock the row so the status cannot change under us. */
export async function lockById(client: PoolClient, id: number) {
  const res = await client.query<{ id: number; user_id: number; status: string }>(
    'SELECT id, user_id, status FROM appointments WHERE id = $1 FOR UPDATE',
    [id],
  );
  return res.rows[0] ?? null;
}

/** The audit row is written by the trg_appointments_audit_status trigger. */
export async function setStatus(client: PoolClient, id: number, status: string) {
  await client.query('UPDATE appointments SET status = $2 WHERE id = $1', [id, status]);
}
