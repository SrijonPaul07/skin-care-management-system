import { afterAll, describe, expect, it } from 'vitest';
import { pool, withTransaction } from '../src/db/pool';

// These tests talk to PostgreSQL directly to prove the rules live in the
// DATABASE, not only in the API code.

afterAll(() => pool.end());

/** Runs SQL that must fail, and returns the PostgreSQL error code. */
async function errorCode(sql: string, params: unknown[] = []): Promise<string | undefined> {
  try {
    await pool.query(sql, params);
  } catch (err) {
    return (err as { code?: string }).code;
  }
  return undefined;
}

async function makeUser(): Promise<number> {
  const r = await pool.query(
    `INSERT INTO users (full_name, email, password_hash)
     VALUES ('DB Test', $1, 'x') RETURNING id`,
    [`db${Date.now()}${Math.random().toString(36).slice(2, 7)}@example.com`],
  );
  return r.rows[0].id;
}

describe('Constraints', () => {
  it('UNIQUE: email cannot repeat', async () => {
    expect(
      await errorCode(`INSERT INTO users (full_name, email, password_hash) VALUES ('A', 'ayesha@example.com', 'x')`),
    ).toBe('23505');
  });

  it('CHECK: email must be lower-case and role must be USER or ADMIN', async () => {
    expect(await errorCode(`INSERT INTO users (full_name, email, password_hash) VALUES ('A', 'UP@example.com', 'x')`)).toBe('23514');
    expect(
      await errorCode(`INSERT INTO users (full_name, email, password_hash, role) VALUES ('A', 'r@example.com', 'x', 'BOSS')`),
    ).toBe('23514');
  });

  it('CHECK: ratings and severities must be 1-5', async () => {
    const userId = await makeUser();
    expect(
      await errorCode(
        `INSERT INTO user_products (user_id, product_id, rating) VALUES ($1, (SELECT MIN(id) FROM products), 6)`,
        [userId],
      ),
    ).toBe('23514');
    expect(
      await errorCode(
        `INSERT INTO user_skin_concerns (user_id, concern_id, severity) VALUES ($1, (SELECT MIN(id) FROM skin_concerns), 0)`,
        [userId],
      ),
    ).toBe('23514');
  });

  it('CHECK: end date cannot be before start date', async () => {
    const userId = await makeUser();
    expect(
      await errorCode(
        `INSERT INTO user_products (user_id, product_id, start_date, end_date)
         VALUES ($1, (SELECT MIN(id) FROM products), '2025-05-10', '2025-05-01')`,
        [userId],
      ),
    ).toBe('23514');
  });

  it('FOREIGN KEY: cannot reference a product that does not exist', async () => {
    const userId = await makeUser();
    expect(await errorCode(`INSERT INTO user_products (user_id, product_id) VALUES ($1, 999999)`, [userId])).toBe('23503');
  });

  it('FOREIGN KEY RESTRICT: cannot delete a category that has products', async () => {
    // 23001 = restrict_violation, raised by ON DELETE RESTRICT
    expect(await errorCode(`DELETE FROM product_categories WHERE name = 'Cleanser'`)).toBe('23001');
  });

  it('CHECK: appointment must be on a half-hour slot within opening hours', async () => {
    const userId = await makeUser();
    expect(
      await errorCode(
        `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason)
         VALUES ($1, CURRENT_DATE + 40, '20:15', 'Late')`,
        [userId],
      ),
    ).toBe('23514');
  });

  it('partial UNIQUE index: a cancelled booking frees its slot', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const r = await pool.query(
      `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason)
       VALUES ($1, CURRENT_DATE + 41, '11:00', 'First') RETURNING id`,
      [a],
    );
    expect(
      await errorCode(
        `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason)
         VALUES ($1, CURRENT_DATE + 41, '11:00', 'Second')`,
        [b],
      ),
    ).toBe('23505');
    await pool.query(`UPDATE appointments SET status = 'CANCELLED' WHERE id = $1`, [r.rows[0].id]);
    await pool.query(
      `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason)
       VALUES ($1, CURRENT_DATE + 41, '11:00', 'Second')`,
      [b],
    );
  });
});

describe('Cascade behaviour', () => {
  it('deleting a routine deletes its steps (ON DELETE CASCADE)', async () => {
    const userId = await makeUser();
    const r = await pool.query(
      `INSERT INTO routines (user_id, name, routine_type) VALUES ($1, 'Temp', 'CUSTOM') RETURNING id`,
      [userId],
    );
    const routineId = r.rows[0].id;
    await pool.query(
      `INSERT INTO routine_products (routine_id, product_id, step_order) VALUES ($1, (SELECT MIN(id) FROM products), 1)`,
      [routineId],
    );
    await pool.query('DELETE FROM routines WHERE id = $1', [routineId]);
    const left = await pool.query('SELECT 1 FROM routine_products WHERE routine_id = $1', [routineId]);
    expect(left.rowCount).toBe(0);
  });
});

describe('Transactions', () => {
  it('ROLLBACK undoes every statement when one fails', async () => {
    const userId = await makeUser();
    await expect(
      withTransaction(async (client) => {
        await client.query(`INSERT INTO routines (user_id, name, routine_type) VALUES ($1, 'Atomic', 'CUSTOM')`, [userId]);
        await client.query(`INSERT INTO routines (user_id, name, routine_type) VALUES ($1, 'Bad', 'LUNCH')`, [userId]);
      }),
    ).rejects.toThrow();
    const r = await pool.query('SELECT 1 FROM routines WHERE user_id = $1', [userId]);
    expect(r.rowCount).toBe(0);
  });

  it('a step-number swap fails without deferral and works with it', async () => {
    const userId = await makeUser();
    const r = await pool.query(
      `INSERT INTO routines (user_id, name, routine_type) VALUES ($1, 'Swap', 'CUSTOM') RETURNING id`,
      [userId],
    );
    const id = r.rows[0].id;
    await pool.query(
      `INSERT INTO routine_products (routine_id, product_id, step_order)
       SELECT $1, p.id, ROW_NUMBER() OVER (ORDER BY p.id) FROM (SELECT id FROM products ORDER BY id LIMIT 2) p`,
      [id],
    );
    const swap = (client: import('pg').PoolClient) =>
      client
        .query('UPDATE routine_products SET step_order = 2 WHERE routine_id = $1 AND step_order = 1', [id])
        .then(() => client.query('UPDATE routine_products SET step_order = 1 WHERE routine_id = $1 AND id = (SELECT MAX(id) FROM routine_products WHERE routine_id = $1)', [id]));

    await expect(withTransaction(swap)).rejects.toMatchObject({ code: '23505' });
    await withTransaction(async (client) => {
      await client.query('SET CONSTRAINTS routine_products_step_unique DEFERRED');
      await swap(client);
    });
  });
});

describe('Views, functions and indexes', () => {
  it('views return data', async () => {
    expect((await pool.query('SELECT * FROM vw_admin_stats')).rows[0].total_products).toBeGreaterThan(0);
    expect((await pool.query('SELECT * FROM vw_product_catalog LIMIT 1')).rows[0].category_name).toBeTruthy();
    const dash = await pool.query(`SELECT * FROM vw_user_dashboard d JOIN users u ON u.id = d.user_id WHERE u.email = 'ayesha@example.com'`);
    expect(dash.rows[0].active_routine_count).toBe(2);
  });

  it('fn_allergy_conflicts finds Fragrance for Ayesha', async () => {
    const r = await pool.query(
      `SELECT f.ingredient_name
       FROM fn_allergy_conflicts((SELECT id FROM users WHERE email = 'ayesha@example.com'),
                                 (SELECT id FROM products WHERE name = 'Bright C Serum')) f`,
    );
    expect(r.rows.map((x) => x.ingredient_name)).toEqual(['Fragrance']);
  });

  it('expected indexes exist', async () => {
    const r = await pool.query(`SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`);
    const names = r.rows.map((x) => x.indexname);
    for (const n of ['uq_appointments_active_slot', 'idx_products_category', 'idx_routines_user', 'progress_one_per_day']) {
      expect(names).toContain(n);
    }
  });
});
