import { Pool, PoolClient, QueryResultRow, types } from 'pg';
import { env } from '../config/env';

// pg returns BIGINT (OID 20) and NUMERIC (OID 1700) as strings to avoid
// precision loss. Our ids and prices are small, so convert them to numbers.
types.setTypeParser(20, (v) => parseInt(v, 10));
types.setTypeParser(1700, (v) => parseFloat(v));
// DATE (OID 1082): keep as 'YYYY-MM-DD' text so time zones never shift the day.
types.setTypeParser(1082, (v) => v);

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
  max: 10,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/** Something that can run a query: the pool, or a client inside a transaction. */
export type Queryable = Pool | PoolClient;

/** Run one parameterized query. Values are always passed separately ($1, $2 ...). */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
  db: Queryable = pool,
): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

/** Run a query and return the first row, or null. */
export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
  db: Queryable = pool,
): Promise<T | null> {
  const rows = await query<T>(text, params, db);
  return rows[0] ?? null;
}

/**
 * Run several statements as one transaction: BEGIN ... COMMIT,
 * or ROLLBACK if anything throws. Nothing is half-saved.
 *
 * actingUserId is stored in the session setting app.current_user_id so that
 * database triggers (e.g. the audit trigger on appointments) know who acted.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  actingUserId?: number,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (actingUserId !== undefined) {
      // third argument true = setting lasts only until the end of this transaction
      await client.query("SELECT set_config('app.current_user_id', $1, true)", [
        String(actingUserId),
      ]);
    }
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
