import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../db/pool';
import { currentUser, optionalAuth, requireAdmin, requireAuth } from '../middleware/auth';
import { idParam, optionalText, parse } from '../middleware/validate';
import * as products from '../repositories/products.repository';
import { logAudit } from '../utils/audit';
import { ApiError, created, ok, paged, pagination } from '../utils/http';

const router = Router();

const optionalId = z.coerce.number().int().positive().optional();
// "1,2,3" -> [1, 2, 3]
const idList = z
  .string()
  .regex(/^\d+(,\d+)*$/, 'must be a comma-separated list of ids')
  .transform((s) => s.split(',').map(Number))
  .optional();
const optionalMoney = z.coerce.number().min(0).max(100000000).optional();
const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category_id: optionalId,
  skin_type_id: optionalId,
  skin_type_ids: idList,
  concern_ids: idList,
  min_price: optionalMoney,
  max_price: optionalMoney,
  usage: z.enum(['all', 'most', 'less']).optional(),
  sort: z.enum(['recommended', 'popular', 'rating', 'price_asc', 'price_desc', 'name']).optional(),
  status: z.enum(['active', 'inactive', 'all']).optional(),
});

const productSchema = z.object({
  category_id: z.number().int().positive(),
  name: z.string().trim().min(2, 'must be at least 2 characters').max(150),
  brand: optionalText(100),
  description: optionalText(2000),
  usage_instructions: optionalText(2000),
  price: z.number().min(0, 'cannot be negative').max(99999999).nullable().optional(),
  is_active: z.boolean().default(true),
  ingredients: z
    .array(z.object({ ingredient_id: z.number().int().positive(), is_key_ingredient: z.boolean().default(false) }))
    .max(60)
    .default([]),
  skin_type_ids: z.array(z.number().int().positive()).max(10).default([]),
  concern_ids: z.array(z.number().int().positive()).max(20).default([]),
  size_label: optionalText(30),
  precautions: optionalText(2000),
  stock_quantity: z.number().int().min(0, 'cannot be negative').max(100000).default(50),
});

// GET /api/products  (public; admins may also see inactive products)
router.get('/', optionalAuth, async (req, res) => {
  const q = parse(listQuery, req.query);
  const { page, limit, offset } = pagination(req.query, 12);
  const isAdmin = req.user?.role === 'ADMIN';

  // Visitors and users only ever see active products; admins choose (default: all).
  const statusMap = { active: true, inactive: false, all: null } as const;
  const isActive = isAdmin ? statusMap[q.status ?? 'all'] : true;

  const skinTypeIds = [...(q.skin_type_ids ?? []), ...(q.skin_type_id ? [q.skin_type_id] : [])];
  const rows = await products.list({
    search: q.q || null,
    categoryId: q.category_id ?? null,
    skinTypeIds: skinTypeIds.length ? skinTypeIds : null,
    concernIds: q.concern_ids ?? null,
    minPrice: q.min_price ?? null,
    maxPrice: q.max_price ?? null,
    usage: q.usage ?? 'all',
    // Logged-in users get their matches first; visitors see a plain A-Z list.
    sort: q.sort ?? (req.user ? 'recommended' : 'name'),
    isActive,
    userId: req.user?.id ?? null,
    limit,
    offset,
  });
  return ok(res, paged(rows, page, limit));
});

// GET /api/products/recommended  (must come before /:id)
router.get('/recommended', requireAuth, async (req, res) => {
  return ok(res, await products.recommendedFor(currentUser(req).id));
});

// GET /api/products/:id  (public; adds allergy warnings for a logged-in user)
router.get('/:id', optionalAuth, async (req, res) => {
  const id = idParam(req.params.id);
  const product = await products.findById(id);
  if (!product || (!product.is_active && req.user?.role !== 'ADMIN')) throw ApiError.notFound('Product');
  const [allergy_conflicts, flags] = req.user
    ? await Promise.all([products.allergyConflicts(req.user.id, id), products.userFlags(req.user.id, id)])
    : [[], null];
  return ok(res, {
    ...product,
    allergy_conflicts,
    wishlisted: flags?.wishlisted ?? false,
    cart_quantity: flags?.cart_quantity ?? 0,
  });
});

// ---- Admin only below ----

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const body = parse(productSchema, req.body);
  const input = { ...body, price: body.price ?? null };
  const admin = currentUser(req);

  // Product + its ingredients + its skin types: all saved, or none.
  const id = await withTransaction(async (client) => {
    const newId = await products.create(client, input);
    await logAudit(admin.id, 'PRODUCT_CREATED', 'product', newId, { name: body.name }, client);
    return newId;
  });
  return created(res, await products.findById(id), 'Product created');
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = idParam(req.params.id);
  const body = parse(productSchema, req.body);
  const admin = currentUser(req);

  await withTransaction(async (client) => {
    const found = await products.update(client, id, { ...body, price: body.price ?? null });
    if (!found) throw ApiError.notFound('Product');
    await logAudit(admin.id, 'PRODUCT_UPDATED', 'product', id, { name: body.name }, client);
  });
  return ok(res, await products.findById(id), 'Product updated');
});

router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const id = idParam(req.params.id);
  const { is_active } = parse(z.object({ is_active: z.boolean() }), req.body);
  const product = await products.setActive(id, is_active);
  if (!product) throw ApiError.notFound('Product');
  await logAudit(currentUser(req).id, is_active ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED', 'product', id);
  return ok(res, product, is_active ? 'Product activated' : 'Product deactivated');
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = idParam(req.params.id);
  try {
    const product = await products.remove(id);
    if (!product) throw ApiError.notFound('Product');
    await logAudit(currentUser(req).id, 'PRODUCT_DELETED', 'product', id, { name: product.name });
    return ok(res, product, 'Product deleted');
  } catch (err) {
    // ON DELETE RESTRICT: users' cabinets or routines still reference it.
    const code = (err as { code?: string }).code;
    if (code === '23001' || code === '23503') {
      throw ApiError.conflict('This product is used in users\' history. Deactivate it instead of deleting.');
    }
    throw err;
  }
});

export default router;
