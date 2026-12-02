import { Router } from 'express';
import { z } from 'zod';
import { query, queryOne } from '../db/pool';
import { currentUser, requireAuth } from '../middleware/auth';
import { idParam, isoDate, optionalText, parse } from '../middleware/validate';
import { logAudit } from '../utils/audit';
import { ApiError, created, ok } from '../utils/http';

// Progress SQL is short, so it lives here instead of a separate repository.
const router = Router();
router.use(requireAuth);

const score = z.number().int().min(1, 'must be 1-5').max(5, 'must be 1-5');
const progressSchema = z.object({
  recorded_date: isoDate,
  acne_severity: score.nullable().optional(),
  dryness_level: score.nullable().optional(),
  oiliness_level: score.nullable().optional(),
  redness_level: score.nullable().optional(),
  overall_condition_score: score,
  image_url: z.url('must be a valid URL').max(2000).nullable().optional(),
  notes: optionalText(2000),
});
type ProgressInput = z.infer<typeof progressSchema>;

const COLUMNS = `id, recorded_date, acne_severity, dryness_level, oiliness_level, redness_level,
                 overall_condition_score, image_url, notes, created_at`;

function checkDate(body: ProgressInput) {
  if (body.recorded_date > new Date().toISOString().slice(0, 10)) {
    throw ApiError.badRequest('recorded_date: cannot be in the future');
  }
}

const values = (b: ProgressInput) => [
  b.recorded_date,
  b.acne_severity ?? null,
  b.dryness_level ?? null,
  b.oiliness_level ?? null,
  b.redness_level ?? null,
  b.overall_condition_score,
  b.image_url ?? null,
  b.notes,
];

// History, newest first, plus averages over all records (aggregate functions).
router.get('/', async (req, res) => {
  const userId = currentUser(req).id;
  const [records, summary] = await Promise.all([
    query(`SELECT ${COLUMNS} FROM progress_records WHERE user_id = $1 ORDER BY recorded_date DESC`, [userId]),
    queryOne(
      `SELECT COUNT(*) AS record_count,
              MIN(recorded_date) AS first_date,
              MAX(recorded_date) AS last_date,
              ROUND(AVG(overall_condition_score), 2) AS avg_overall,
              ROUND(AVG(acne_severity), 2) AS avg_acne,
              ROUND(AVG(dryness_level), 2) AS avg_dryness,
              ROUND(AVG(oiliness_level), 2) AS avg_oiliness,
              ROUND(AVG(redness_level), 2) AS avg_redness
       FROM progress_records WHERE user_id = $1`,
      [userId],
    ),
  ]);
  return ok(res, { records, summary });
});

// Chart data from the database function fn_user_skin_score_trend (uses LAG).
router.get('/trend', async (req, res) => {
  const rows = await query(
    `SELECT t.recorded_date, t.overall_score, t.change_from_previous,
            pr.acne_severity, pr.dryness_level, pr.oiliness_level, pr.redness_level
     FROM fn_user_skin_score_trend($1) t
     JOIN progress_records pr ON pr.user_id = $1 AND pr.recorded_date = t.recorded_date
     ORDER BY t.recorded_date`,
    [currentUser(req).id],
  );
  return ok(res, rows);
});

router.get('/:id', async (req, res) => {
  const row = await queryOne(`SELECT ${COLUMNS} FROM progress_records WHERE id = $1 AND user_id = $2`, [
    idParam(req.params.id),
    currentUser(req).id,
  ]);
  if (!row) throw ApiError.notFound('Progress record');
  return ok(res, row);
});

router.post('/', async (req, res) => {
  const user = currentUser(req);
  const body = parse(progressSchema, req.body);
  checkDate(body);
  const row = await queryOne<{ id: number }>(
    `INSERT INTO progress_records
       (user_id, recorded_date, acne_severity, dryness_level, oiliness_level, redness_level,
        overall_condition_score, image_url, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING ${COLUMNS}`,
    [user.id, ...values(body)],
  );
  await logAudit(user.id, 'PROGRESS_RECORDED', 'progress_record', row!.id, { date: body.recorded_date });
  return created(res, row, 'Progress saved');
});

router.put('/:id', async (req, res) => {
  const user = currentUser(req);
  const body = parse(progressSchema, req.body);
  checkDate(body);
  const row = await queryOne(
    `UPDATE progress_records
     SET recorded_date = $3, acne_severity = $4, dryness_level = $5, oiliness_level = $6,
         redness_level = $7, overall_condition_score = $8, image_url = $9, notes = $10
     WHERE id = $1 AND user_id = $2
     RETURNING ${COLUMNS}`,
    [idParam(req.params.id), user.id, ...values(body)],
  );
  if (!row) throw ApiError.notFound('Progress record');
  return ok(res, row, 'Progress updated');
});

router.delete('/:id', async (req, res) => {
  const row = await queryOne('DELETE FROM progress_records WHERE id = $1 AND user_id = $2 RETURNING id', [
    idParam(req.params.id),
    currentUser(req).id,
  ]);
  if (!row) throw ApiError.notFound('Progress record');
  return ok(res, row, 'Progress record deleted');
});

export default router;
