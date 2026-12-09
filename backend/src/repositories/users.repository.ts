import { pool, query, queryOne, Queryable } from '../db/pool';

// Columns that are safe to send to the client (never password_hash).
const PUBLIC_COLUMNS = `id, full_name, email, role, phone, date_of_birth, gender,
                        is_active, created_at, updated_at`;

export interface PublicUser {
  id: number;
  full_name: string;
  email: string;
  role: 'USER' | 'ADMIN';
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export function findByEmailWithHash(email: string) {
  return queryOne<PublicUser & { password_hash: string }>(
    `SELECT ${PUBLIC_COLUMNS}, password_hash FROM users WHERE email = $1`,
    [email],
  );
}

/** Phone numbers are stored as typed; compare digits only, so "+880 1711-000001" matches "01711000001". */
export function findByPhoneWithHash(phone: string) {
  return queryOne<PublicUser & { password_hash: string }>(
    `SELECT ${PUBLIC_COLUMNS}, password_hash FROM users
     WHERE regexp_replace(phone, '\\D', '', 'g') = regexp_replace($1, '\\D', '', 'g')
        OR regexp_replace(phone, '\\D', '', 'g') = '880' || ltrim(regexp_replace($1, '\\D', '', 'g'), '0')
        OR '880' || ltrim(regexp_replace(phone, '\\D', '', 'g'), '0') = regexp_replace($1, '\\D', '', 'g')
     LIMIT 1`,
    [phone],
  );
}

/** Admin: replace a user's password (used for "forgot password" help). */
export function setPasswordHash(id: number, passwordHash: string) {
  return queryOne<{ id: number; email: string }>(
    'UPDATE users SET password_hash = $2 WHERE id = $1 RETURNING id, email',
    [id, passwordHash],
  );
}

export function findById(id: number) {
  return queryOne<PublicUser>(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
}

export function create(
  data: {
    fullName: string;
    email: string;
    passwordHash: string;
    phone: string | null;
    dateOfBirth: string | null;
    gender: string | null;
  },
  db: Queryable = pool,
) {
  return queryOne<PublicUser>(
    `INSERT INTO users (full_name, email, password_hash, phone, date_of_birth, gender)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${PUBLIC_COLUMNS}`,
    [data.fullName, data.email, data.passwordHash, data.phone, data.dateOfBirth, data.gender],
    db,
  );
}

/** Admin list: search by name/email (pass a LIKE pattern), with per-user activity counts. */
export function listForAdmin(search: string | null, limit: number, offset: number) {
  return query<PublicUser & { routine_count: number; appointment_count: number; total_count: number }>(
    `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.is_active, u.created_at,
            COUNT(DISTINCT r.id) AS routine_count,
            COUNT(DISTINCT a.id) AS appointment_count,
            COUNT(*) OVER () AS total_count
     FROM users u
     LEFT JOIN routines r     ON r.user_id = u.id
     LEFT JOIN appointments a ON a.user_id = u.id
     WHERE ($1::text IS NULL OR u.full_name ILIKE $1 OR u.email ILIKE $1)
     GROUP BY u.id
     ORDER BY u.created_at DESC, u.id DESC
     LIMIT $2 OFFSET $3`,
    [search, limit, offset],
  );
}

export function setActive(id: number, isActive: boolean) {
  return queryOne<PublicUser>(
    `UPDATE users SET is_active = $2 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [id, isActive],
  );
}
