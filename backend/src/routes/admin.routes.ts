import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requireAdmin, requireAuth } from '../middleware/auth';
import { idParam, optionalText, parse } from '../middleware/validate';
import * as admin from '../repositories/admin.repository';
import { likePattern } from '../repositories/products.repository';
import * as users from '../repositories/users.repository';
import { logAudit } from '../utils/audit';
import { ApiError, ok, paged, pagination } from '../utils/http';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/stats', async (_req, res) => {
  const [totals, appointmentsByStatus, productsPerCategory, skinTypes, topProducts, allergens, recentUsers, ordersPerDay] =
    await Promise.all([
      admin.stats(),
      admin.appointmentsByStatus(),
      admin.productsPerCategory(),
      admin.skinTypeDistribution(),
      admin.topProducts(),
      admin.commonAllergens(),
      admin.recentRegistrations(),
      admin.ordersPerDay(),
    ]);
  return ok(res, {
    totals,
    appointmentsByStatus,
    productsPerCategory,
    skinTypes,
    topProducts,
    allergens,
    recentUsers,
    ordersPerDay,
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

// "Forgot password?": there is no email service, so the clinic resets the password
// and tells the user the temporary one in person or by phone.
router.post('/users/:id/reset-password', async (req, res) => {
  const id = idParam(req.params.id);
  const me = currentUser(req);
  if (id === me.id) throw ApiError.badRequest('Change your own password from your account instead');
  // 10 random characters plus a letter and a digit, so it meets the password rules.
  const temporary = `${crypto.randomBytes(8).toString('base64url').slice(0, 10)}a1`;
  const user = await users.setPasswordHash(id, await bcrypt.hash(temporary, 10));
  if (!user) throw ApiError.notFound('User');
  await logAudit(me.id, 'USER_PASSWORD_RESET', 'user', id, { email: user.email });
  return ok(res, { temporary_password: temporary }, 'Password reset. Give the user this temporary password.');
});

// ---- Journal moderation ----
router.get('/journal', async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['FLAGGED', 'REVIEWED']).optional() }), req.query);
  const { page, limit, offset } = pagination(req.query, 20);
  return ok(res, paged(await admin.journalEntries(status ?? null, limit, offset), page, limit));
});

router.patch('/journal/:id/review', async (req, res) => {
  const id = idParam(req.params.id);
  const me = currentUser(req);
  const { note } = parse(z.object({ note: optionalText(1000) }), req.body ?? {});
  const row = await admin.reviewJournalEntry(id, me.id, note);
  if (!row) throw ApiError.notFound('Flagged journal entry');
  await logAudit(me.id, 'JOURNAL_REVIEWED', 'progress_record', id);
  return ok(res, row, 'Marked as reviewed');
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
