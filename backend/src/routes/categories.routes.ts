import { Router } from 'express';
import { z } from 'zod';
import { query, queryOne } from '../db/pool';
import { currentUser, requireAdmin, requireAuth } from '../middleware/auth';
import { idParam, optionalText, parse } from '../middleware/validate';
import { logAudit } from '../utils/audit';
import { ApiError, created, ok } from '../utils/http';

// Categories are small, so their SQL lives here instead of a separate repository.
const router = Router();

const categorySchema = z.object({
  name: z.string().trim().min(2, 'must be at least 2 characters').max(100),
  description: optionalText(500),
});

// GET /api/categories : every category with its product counts (LEFT JOIN keeps empty ones).
router.get('/', async (_req, res) => {
  const rows = await query(
    `SELECT c.id, c.name, c.description, c.is_active,
            COUNT(p.id)                          AS product_count,
            COUNT(p.id) FILTER (WHERE p.is_active) AS active_product_count
     FROM product_categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.name`,
  );
  return ok(res, rows);
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const body = parse(categorySchema, req.body);
  const row = await queryOne<{ id: number }>(
    `INSERT INTO product_categories (name, description) VALUES ($1, $2)
     RETURNING id, name, description, is_active`,
    [body.name, body.description],
  );
  await logAudit(currentUser(req).id, 'CATEGORY_CREATED', 'category', row!.id, { name: body.name });
  return created(res, row, 'Category created');
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = idParam(req.params.id);
  const body = parse(categorySchema, req.body);
  const row = await queryOne(
    `UPDATE product_categories SET name = $2, description = $3 WHERE id = $1
     RETURNING id, name, description, is_active`,
    [id, body.name, body.description],
  );
  if (!row) throw ApiError.notFound('Category');
  await logAudit(currentUser(req).id, 'CATEGORY_UPDATED', 'category', id, { name: body.name });
  return ok(res, row, 'Category updated');
});

router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const id = idParam(req.params.id);
  const { is_active } = parse(z.object({ is_active: z.boolean() }), req.body);
  const row = await queryOne(
    `UPDATE product_categories SET is_active = $2 WHERE id = $1
     RETURNING id, name, description, is_active`,
    [id, is_active],
  );
  if (!row) throw ApiError.notFound('Category');
  await logAudit(currentUser(req).id, is_active ? 'CATEGORY_ACTIVATED' : 'CATEGORY_DEACTIVATED', 'category', id);
  return ok(res, row, is_active ? 'Category activated' : 'Category deactivated');
});

export default router;
