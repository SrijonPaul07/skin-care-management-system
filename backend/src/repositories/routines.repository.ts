import { PoolClient } from 'pg';
import { query, queryOne } from '../db/pool';

export interface StepInput {
  product_id: number;
  frequency: string | null;
  usage_instructions: string | null;
  notes: string | null;
}

export interface RoutineInput {
  name: string;
  routine_type: string;
  description: string | null;
  is_active: boolean;
}

/** The user's routines with step counts and the product names in order. */
export function listForUser(userId: number) {
  return query(
    `SELECT r.id, r.name, r.routine_type, r.description, r.is_active, r.created_at, r.updated_at,
            COUNT(rp.id) AS step_count,
            COALESCE(array_agg(p.name ORDER BY rp.step_order)
                     FILTER (WHERE rp.id IS NOT NULL), '{}') AS product_names
     FROM routines r
     LEFT JOIN routine_products rp ON rp.routine_id = r.id
     LEFT JOIN products p          ON p.id = rp.product_id
     WHERE r.user_id = $1
     GROUP BY r.id
     ORDER BY r.is_active DESC,
              CASE r.routine_type WHEN 'MORNING' THEN 1 WHEN 'NIGHT' THEN 2 WHEN 'WEEKLY' THEN 3 ELSE 4 END,
              r.name`,
    [userId],
  );
}

export function findForUser(id: number, userId: number) {
  return queryOne(
    `SELECT id, user_id, name, routine_type, description, is_active, created_at, updated_at
     FROM routines WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
}

export function listSteps(routineId: number, userId: number) {
  return query(
    `SELECT rp.id, rp.step_order, rp.product_id, p.name AS product_name, p.brand,
            c.name AS category_name, p.is_active AS product_is_active,
            rp.frequency, rp.usage_instructions, rp.notes,
            EXISTS (SELECT 1
                    FROM product_ingredients pi
                    JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
                    WHERE pi.product_id = rp.product_id AND ua.user_id = $2) AS has_allergy_conflict
     FROM routine_products rp
     JOIN products p           ON p.id = rp.product_id
     JOIN product_categories c ON c.id = p.category_id
     WHERE rp.routine_id = $1
     ORDER BY rp.step_order`,
    [routineId, userId],
  );
}

/** Lock the routine row so two requests cannot change its steps at the same time. */
export async function lockForUser(client: PoolClient, id: number, userId: number): Promise<boolean> {
  const res = await client.query('SELECT id FROM routines WHERE id = $1 AND user_id = $2 FOR UPDATE', [id, userId]);
  return res.rowCount === 1;
}

export async function create(client: PoolClient, userId: number, r: RoutineInput): Promise<number> {
  const res = await client.query<{ id: number }>(
    `INSERT INTO routines (user_id, name, routine_type, description, is_active)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [userId, r.name, r.routine_type, r.description, r.is_active],
  );
  return res.rows[0].id;
}

export async function update(client: PoolClient, id: number, r: RoutineInput) {
  await client.query(
    `UPDATE routines SET name = $2, routine_type = $3, description = $4, is_active = $5 WHERE id = $1`,
    [id, r.name, r.routine_type, r.description, r.is_active],
  );
}

/** Insert steps numbered 1, 2, 3 ... in the given order. */
export async function insertSteps(client: PoolClient, routineId: number, steps: StepInput[], startAt = 1) {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    await client.query(
      `INSERT INTO routine_products (routine_id, product_id, step_order, frequency, usage_instructions, notes)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [routineId, s.product_id, startAt + i, s.frequency, s.usage_instructions, s.notes],
    );
  }
}

export async function deleteSteps(client: PoolClient, routineId: number) {
  await client.query('DELETE FROM routine_products WHERE routine_id = $1', [routineId]);
}

export async function nextStepOrder(client: PoolClient, routineId: number): Promise<number> {
  const res = await client.query<{ next: number }>(
    'SELECT COALESCE(MAX(step_order), 0) + 1 AS next FROM routine_products WHERE routine_id = $1',
    [routineId],
  );
  return res.rows[0].next;
}

export async function updateStep(client: PoolClient, routineId: number, stepId: number, s: StepInput) {
  const res = await client.query(
    `UPDATE routine_products
     SET product_id = $3, frequency = $4, usage_instructions = $5, notes = $6
     WHERE id = $2 AND routine_id = $1`,
    [routineId, stepId, s.product_id, s.frequency, s.usage_instructions, s.notes],
  );
  return res.rowCount === 1;
}

export async function deleteStep(client: PoolClient, routineId: number, stepId: number) {
  const res = await client.query('DELETE FROM routine_products WHERE id = $2 AND routine_id = $1', [
    routineId,
    stepId,
  ]);
  return res.rowCount === 1;
}

/** Close gaps after a delete: 1, 3, 4 becomes 1, 2, 3 (ROW_NUMBER window function). */
export async function renumberSteps(client: PoolClient, routineId: number) {
  await client.query(
    `UPDATE routine_products rp
     SET step_order = x.new_order
     FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY step_order) AS new_order
           FROM routine_products WHERE routine_id = $1) x
     WHERE rp.id = x.id AND rp.step_order <> x.new_order`,
    [routineId],
  );
}

export async function stepIds(client: PoolClient, routineId: number): Promise<number[]> {
  const res = await client.query<{ id: number }>('SELECT id FROM routine_products WHERE routine_id = $1', [
    routineId,
  ]);
  return res.rows.map((r) => r.id);
}

/**
 * Give steps new positions. While moving step 1 to 2 and step 2 to 1,
 * two rows briefly share a number, so the UNIQUE check is DEFERRED
 * to COMMIT, when the final order is valid again.
 */
export async function reorder(client: PoolClient, routineId: number, orderedIds: number[]) {
  await client.query('SET CONSTRAINTS routine_products_step_unique DEFERRED');
  for (let i = 0; i < orderedIds.length; i++) {
    await client.query('UPDATE routine_products SET step_order = $3 WHERE id = $2 AND routine_id = $1', [
      routineId,
      orderedIds[i],
      i + 1,
    ]);
  }
}

export function remove(id: number, userId: number) {
  // routine_products rows go too (ON DELETE CASCADE).
  return queryOne('DELETE FROM routines WHERE id = $1 AND user_id = $2 RETURNING id, name', [id, userId]);
}

/** Which of these product ids are missing or inactive. */
export async function unavailableProducts(client: PoolClient, productIds: number[]): Promise<number[]> {
  if (productIds.length === 0) return [];
  const res = await client.query<{ id: number }>(
    `SELECT x.id
     FROM unnest($1::bigint[]) AS x(id)
     LEFT JOIN products p ON p.id = x.id
     WHERE p.id IS NULL OR NOT p.is_active`,
    [productIds],
  );
  return res.rows.map((r) => r.id);
}

/**
 * Routine tracker for one day: the user's newest active MORNING and NIGHT routine,
 * each step with a "done" flag from routine_step_logs (LEFT JOIN on that date).
 */
export function trackerForDay(userId: number, day: string) {
  return query(
    `SELECT r.id, r.name, r.routine_type,
            COALESCE(json_agg(json_build_object(
                       'id', rp.id, 'step_order', rp.step_order, 'product_id', p.id,
                       'product_name', p.name, 'category_name', c.name, 'brand', p.brand,
                       'done', l.routine_product_id IS NOT NULL)
                     ORDER BY rp.step_order) FILTER (WHERE rp.id IS NOT NULL), '[]') AS steps
     FROM (
       SELECT DISTINCT ON (routine_type) id, name, routine_type
       FROM routines
       WHERE user_id = $1 AND is_active AND routine_type IN ('MORNING', 'NIGHT')
       ORDER BY routine_type, updated_at DESC, id DESC
     ) r
     LEFT JOIN routine_products rp  ON rp.routine_id = r.id
     LEFT JOIN products p           ON p.id = rp.product_id
     LEFT JOIN product_categories c ON c.id = p.category_id
     LEFT JOIN routine_step_logs l  ON l.routine_product_id = rp.id AND l.log_date = $2
     GROUP BY r.id, r.name, r.routine_type
     ORDER BY CASE r.routine_type WHEN 'MORNING' THEN 1 ELSE 2 END`,
    [userId, day],
  );
}

/** Tick or untick one step for a day. Returns false if the step is not the user's. */
export async function setStepDone(userId: number, stepId: number, day: string, done: boolean): Promise<boolean> {
  const owned = await queryOne(
    `SELECT rp.id FROM routine_products rp JOIN routines r ON r.id = rp.routine_id
     WHERE rp.id = $1 AND r.user_id = $2`,
    [stepId, userId],
  );
  if (!owned) return false;
  if (done) {
    await query(
      `INSERT INTO routine_step_logs (routine_product_id, log_date) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [stepId, day],
    );
  } else {
    await query('DELETE FROM routine_step_logs WHERE routine_product_id = $1 AND log_date = $2', [stepId, day]);
  }
  return true;
}

/** "Mark as done": tick every step of the routine for that day in one statement. */
export function completeRoutine(userId: number, routineId: number, day: string) {
  return query(
    `INSERT INTO routine_step_logs (routine_product_id, log_date)
     SELECT rp.id, $3::date
     FROM routine_products rp JOIN routines r ON r.id = rp.routine_id
     WHERE r.id = $2 AND r.user_id = $1
     ON CONFLICT DO NOTHING
     RETURNING routine_product_id`,
    [userId, routineId, day],
  );
}

/**
 * Days in a row (ending today or yesterday) on which every step of the routine was done.
 * Gaps-and-islands: date minus ROW_NUMBER() is constant inside a run of consecutive days.
 */
export function streak(userId: number, routineId: number, today: string) {
  return queryOne<{ streak: number }>(
    `WITH steps AS (
       SELECT rp.id FROM routine_products rp JOIN routines r ON r.id = rp.routine_id
       WHERE r.id = $2 AND r.user_id = $1
     ),
     full_days AS (
       SELECT l.log_date
       FROM routine_step_logs l
       WHERE l.routine_product_id IN (SELECT id FROM steps)
       GROUP BY l.log_date
       HAVING COUNT(*) = (SELECT COUNT(*) FROM steps)
     ),
     islands AS (
       SELECT log_date, log_date - (ROW_NUMBER() OVER (ORDER BY log_date))::int AS grp
       FROM full_days
     )
     SELECT COALESCE(MAX(cnt), 0)::int AS streak
     FROM (
       SELECT grp, COUNT(*) AS cnt, MAX(log_date) AS last_day
       FROM islands GROUP BY grp
     ) runs
     WHERE last_day >= $3::date - 1`,
    [userId, routineId, today],
  );
}
