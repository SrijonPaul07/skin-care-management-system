import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requireAuth } from '../middleware/auth';
import { idParam, isoDate, optionalText, parse, rating } from '../middleware/validate';
import { allergyConflicts } from '../repositories/products.repository';
import * as cabinet from '../repositories/userProducts.repository';
import { logAudit } from '../utils/audit';
import { ApiError, created, ok } from '../utils/http';

const router = Router();
router.use(requireAuth);

const STATUSES = ['CURRENT', 'FINISHED', 'PAUSED', 'DISCONTINUED'] as const;

const fields = {
  start_date: isoDate.nullable().optional(),
  end_date: isoDate.nullable().optional(),
  status: z.enum(STATUSES).default('CURRENT'),
  frequency: optionalText(100),
  personal_notes: optionalText(2000),
  rating: rating.nullable().optional(),
};

const createSchema = z.object({ product_id: z.number().int().positive(), ...fields });
const updateSchema = z.object(fields);

function normalise<T extends { start_date?: string | null; end_date?: string | null; rating?: number | null }>(b: T) {
  if (b.start_date && b.end_date && b.end_date < b.start_date) {
    throw ApiError.badRequest('end_date: cannot be before start date');
  }
  return { ...b, start_date: b.start_date ?? null, end_date: b.end_date ?? null, rating: b.rating ?? null };
}

router.get('/', async (req, res) => {
  const status = typeof req.query.status === 'string' && (STATUSES as readonly string[]).includes(req.query.status)
    ? req.query.status
    : null;
  return ok(res, await cabinet.listForUser(currentUser(req).id, status));
});

router.post('/', async (req, res) => {
  const user = currentUser(req);
  const body = normalise(parse(createSchema, req.body));

  const product = await cabinet.isProductActive(body.product_id);
  if (!product) throw ApiError.notFound('Product');
  if (!product.is_active) throw ApiError.badRequest('This product is no longer available');

  const row = await cabinet.create(user.id, body);
  await logAudit(user.id, 'USER_PRODUCT_ADDED', 'user_product', row!.id, { product_id: body.product_id });

  // Tell the user straight away if the product contains one of their allergens.
  const conflicts = await allergyConflicts(user.id, body.product_id);
  const message = conflicts.length
    ? `Added. Warning: contains ${conflicts.map((c) => c.ingredient_name).join(', ')}, which you listed as an allergy.`
    : 'Product added to your cabinet';
  return created(res, { ...(await cabinet.findForUser(row!.id, user.id)), allergy_conflicts: conflicts }, message);
});

router.put('/:id', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const body = normalise(parse(updateSchema, req.body));
  const row = await cabinet.update(id, user.id, body);
  if (!row) throw ApiError.notFound('Cabinet item');
  return ok(res, await cabinet.findForUser(id, user.id), 'Cabinet item updated');
});

router.delete('/:id', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const row = await cabinet.remove(id, user.id);
  if (!row) throw ApiError.notFound('Cabinet item');
  await logAudit(user.id, 'USER_PRODUCT_REMOVED', 'user_product', id);
  return ok(res, row, 'Removed from your cabinet');
});

export default router;
