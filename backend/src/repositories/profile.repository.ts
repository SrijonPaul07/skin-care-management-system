import { PoolClient } from 'pg';
import { query, queryOne } from '../db/pool';

export function getProfile(userId: number) {
  return queryOne(
    `SELECT sp.id, sp.user_id, sp.skin_type_id, st.name AS skin_type, sp.notes,
            sp.sensitivity, sp.primary_goal, sp.budget_min, sp.budget_max, sp.quiz_completed_at,
            sp.created_at, sp.updated_at
     FROM skin_profiles sp
     LEFT JOIN skin_types st ON st.id = sp.skin_type_id
     WHERE sp.user_id = $1`,
    [userId],
  );
}

/** Insert the profile, or update it if the user already has one (UPSERT). */
export function upsertProfile(userId: number, skinTypeId: number | null, notes: string | null) {
  return queryOne(
    `INSERT INTO skin_profiles (user_id, skin_type_id, notes)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id)
     DO UPDATE SET skin_type_id = EXCLUDED.skin_type_id, notes = EXCLUDED.notes
     RETURNING id`,
    [userId, skinTypeId, notes],
  );
}

export function getConcerns(userId: number) {
  return query(
    `SELECT sc.id AS concern_id, sc.name, usc.severity, usc.notes
     FROM user_skin_concerns usc
     JOIN skin_concerns sc ON sc.id = usc.concern_id
     WHERE usc.user_id = $1
     ORDER BY usc.severity DESC, sc.name`,
    [userId],
  );
}

/** Replace the user's whole concern list. Called inside a transaction. */
export async function replaceConcerns(
  client: PoolClient,
  userId: number,
  concerns: { concern_id: number; severity: number; notes: string | null }[],
) {
  await client.query('DELETE FROM user_skin_concerns WHERE user_id = $1', [userId]);
  for (const c of concerns) {
    await client.query(
      `INSERT INTO user_skin_concerns (user_id, concern_id, severity, notes)
       VALUES ($1, $2, $3, $4)`,
      [userId, c.concern_id, c.severity, c.notes],
    );
  }
}

export function getAllergies(userId: number) {
  return query(
    `SELECT i.id AS ingredient_id, i.name, ua.notes
     FROM user_allergies ua
     JOIN ingredients i ON i.id = ua.ingredient_id
     WHERE ua.user_id = $1
     ORDER BY i.name`,
    [userId],
  );
}

/** Replace the user's allergy list. Called inside a transaction. */
export async function replaceAllergies(client: PoolClient, userId: number, ingredientIds: number[]) {
  await client.query('DELETE FROM user_allergies WHERE user_id = $1', [userId]);
  if (ingredientIds.length > 0) {
    // One INSERT for the whole list: unnest turns the array into rows.
    await client.query(
      `INSERT INTO user_allergies (user_id, ingredient_id)
       SELECT $1, unnest($2::bigint[])`,
      [userId, ingredientIds],
    );
  }
}

export interface QuizAnswers {
  skin_type_id: number;
  sensitivity: 'LOW' | 'MEDIUM' | 'HIGH';
  primary_goal: 'CLEAR_SKIN' | 'GLOW' | 'HYDRATION_REPAIR' | 'OIL_CONTROL';
  budget_min: number;
  budget_max: number;
}

/** Save the quiz answers on the profile (UPSERT). Called inside a transaction. */
export async function saveQuiz(client: PoolClient, userId: number, q: QuizAnswers) {
  await client.query(
    `INSERT INTO skin_profiles
       (user_id, skin_type_id, sensitivity, primary_goal, budget_min, budget_max, quiz_completed_at)
     VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
     ON CONFLICT (user_id) DO UPDATE
     SET skin_type_id = EXCLUDED.skin_type_id,
         sensitivity = EXCLUDED.sensitivity,
         primary_goal = EXCLUDED.primary_goal,
         budget_min = EXCLUDED.budget_min,
         budget_max = EXCLUDED.budget_max,
         quiz_completed_at = EXCLUDED.quiz_completed_at`,
    [userId, q.skin_type_id, q.sensitivity, q.primary_goal, q.budget_min, q.budget_max],
  );
}

/**
 * Replace concerns from the quiz, keeping the severity the user already gave
 * for a concern they pick again (new ones start at 3).
 */
export async function replaceConcernsKeepingSeverity(client: PoolClient, userId: number, concernIds: number[]) {
  await client.query(
    'DELETE FROM user_skin_concerns WHERE user_id = $1 AND NOT (concern_id = ANY($2::bigint[]))',
    [userId, concernIds],
  );
  if (concernIds.length > 0) {
    await client.query(
      `INSERT INTO user_skin_concerns (user_id, concern_id, severity)
       SELECT $1, unnest($2::bigint[]), 3
       ON CONFLICT (user_id, concern_id) DO NOTHING`,
      [userId, concernIds],
    );
  }
}
