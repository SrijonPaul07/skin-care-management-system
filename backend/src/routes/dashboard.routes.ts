import { Router } from 'express';
import { query, queryOne } from '../db/pool';
import { currentUser, requireAuth } from '../middleware/auth';
import { ok } from '../utils/http';

const router = Router();
router.use(requireAuth);

// GET /api/dashboard : the user's summary from the vw_user_dashboard view
// plus their active routines.
router.get('/', async (req, res) => {
  const userId = currentUser(req).id;
  const [summary, routines] = await Promise.all([
    queryOne('SELECT * FROM vw_user_dashboard WHERE user_id = $1', [userId]),
    query(
      `SELECT r.id, r.name, r.routine_type, COUNT(rp.id) AS step_count,
              COALESCE(array_agg(p.name ORDER BY rp.step_order)
                       FILTER (WHERE rp.id IS NOT NULL), '{}') AS product_names
       FROM routines r
       LEFT JOIN routine_products rp ON rp.routine_id = r.id
       LEFT JOIN products p          ON p.id = rp.product_id
       WHERE r.user_id = $1 AND r.is_active
       GROUP BY r.id
       ORDER BY CASE r.routine_type WHEN 'MORNING' THEN 1 WHEN 'NIGHT' THEN 2 ELSE 3 END, r.name
       LIMIT 4`,
      [userId],
    ),
  ]);
  return ok(res, { summary, routines });
});

export default router;
