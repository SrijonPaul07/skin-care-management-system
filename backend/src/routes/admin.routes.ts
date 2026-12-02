import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requireAdmin, requireAuth } from '../middleware/auth';
import { idParam, parse } from '../middleware/validate';
import * as admin from '../repositories/admin.repository';
import { likePattern } from '../repositories/products.repository';
import * as users from '../repositories/users.repository';
import { logAudit } from '../utils/audit';
import { ApiError, ok, paged, pagination } from '../utils/http';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/stats', async (_req, res) => {
  const [totals, appointmentsByStatus, productsPerCategory, skinTypes, topProducts, allergens, recentUsers] =
    await Promise.all([
      admin.stats(),
      admin.appointmentsByStatus(),
      admin.productsPerCategory(),
      admin.skinTypeDistribution(),
      admin.topProducts(),
      admin.commonAllergens(),
      admin.recentRegistrations(),
    ]);
  return ok(res, {
    totals,
    appointmentsByStatus,
    productsPerCategory,
    skinTypes,
    topProducts,
    allergens,
    recentUsers,
  });
});

router.get('/users', async (req, res) => {
  const { q } = parse(z.object({ q: z.string().trim().max(100).optional() }), req.query);
  const { page, limit, offset } = pagination(req.query, 20);
  const rows = await users.listForAdmin(likePattern(q ?? null), limit, offset);
  return ok(res, paged(rows, page, limit));
});

router.patch('/users/:id/status', async (req, res) => {
  const id = idParam(req.params.id);
  const { is_active } = parse(z.object({ is_active: z.boolean() }), req.body);
  const me = currentUser(req);
  if (id === me.id) throw ApiError.badRequest('You cannot deactivate your own account');

  const user = await users.setActive(id, is_active);
  if (!user) throw ApiError.notFound('User');
  await logAudit(me.id, is_active ? 'USER_ACTIVATED' : 'USER_DEACTIVATED', 'user', id, { email: user.email });
  return ok(res, user, is_active ? 'User activated' : 'User deactivated');
});

router.get('/audit-logs', async (req, res) => {
  const { action } = parse(z.object({ action: z.string().trim().max(100).optional() }), req.query);
  const { page, limit, offset } = pagination(req.query, 25);
  const [rows, actions] = await Promise.all([
    admin.auditLogs(action || null, limit, offset),
    admin.auditActions(),
  ]);
  return ok(res, { ...paged(rows, page, limit), actions: actions.map((a) => a.action) });
});

export default router;
