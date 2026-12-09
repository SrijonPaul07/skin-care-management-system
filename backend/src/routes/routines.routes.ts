import { Router } from 'express';
import { PoolClient } from 'pg';
import { z } from 'zod';
import { withTransaction } from '../db/pool';
import { currentUser, requireAuth } from '../middleware/auth';
import { idParam, isoDate, optionalText, parse } from '../middleware/validate';
import * as routines from '../repositories/routines.repository';
import { logAudit } from '../utils/audit';
import { ApiError, created, ok } from '../utils/http';

const router = Router();
router.use(requireAuth);

const stepSchema = z.object({
  product_id: z.number().int().positive(),
  frequency: optionalText(100),
  usage_instructions: optionalText(1000),
  notes: optionalText(1000),
});

const routineFields = {
  name: z.string().trim().min(2, 'must be at least 2 characters').max(150),
  routine_type: z.enum(['MORNING', 'NIGHT', 'WEEKLY', 'CUSTOM']),
  description: optionalText(2000),
  is_active: z.boolean().default(true),
};

const createSchema = z.object({ ...routineFields, steps: z.array(stepSchema).max(20).default([]) });
const updateSchema = z.object({ ...routineFields, steps: z.array(stepSchema).max(20).optional() });
const reorderSchema = z.object({ order: z.array(z.number().int().positive()).min(1).max(20) });

async function ensureProductsAvailable(client: PoolClient, productIds: number[]) {
  const bad = await routines.unavailableProducts(client, [...new Set(productIds)]);
  if (bad.length) throw ApiError.badRequest(`These products are not available: ${bad.join(', ')}`);
}

async function routineWithSteps(id: number, userId: number) {
  const routine = await routines.findForUser(id, userId);
  if (!routine) throw ApiError.notFound('Routine');
  return { ...routine, steps: await routines.listSteps(id, userId) };
}

router.get('/', async (req, res) => ok(res, await routines.listForUser(currentUser(req).id)));

// ---- Routine tracker (Glowwy "My routine") ----

/** The browser sends its own local date; accept today and up to 7 days back. */
function trackerDay(value: unknown): string {
  const day = parse(isoDate.optional(), value) ?? new Date().toISOString().slice(0, 10);
  const diffDays = (Date.parse(day) - Date.now()) / 86_400_000;
  if (diffDays > 1) throw ApiError.badRequest('date: cannot be in the future');
  if (diffDays < -8) throw ApiError.badRequest('date: you can only update the last 7 days');
  return day;
}

/** Today's morning and night routines, each with its steps (done or not) and its streak. */
async function trackerResponse(userId: number, day: string) {
  const list = await routines.trackerForDay(userId, day);
  const withStreaks = await Promise.all(
    list.map(async (r) => ({ ...r, streak: (await routines.streak(userId, r.id, day))?.streak ?? 0 })),
  );
  return { date: day, routines: withStreaks };
}

router.get('/tracker', async (req, res) => {
  const user = currentUser(req);
  return ok(res, await trackerResponse(user.id, trackerDay(req.query.date)));
});

router.post('/steps/:stepId/check', async (req, res) => {
  const user = currentUser(req);
  const body = parse(z.object({ date: isoDate, done: z.boolean() }), req.body);
  const day = trackerDay(body.date);
  const found = await routines.setStepDone(user.id, idParam(req.params.stepId, 'step id'), day, body.done);
  if (!found) throw ApiError.notFound('Routine step');
  return ok(res, await trackerResponse(user.id, day), body.done ? 'Step done' : 'Step unticked');
});

router.post('/:id/complete', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const body = parse(z.object({ date: isoDate }), req.body);
  const day = trackerDay(body.date);
  if (!(await routines.findForUser(id, user.id))) throw ApiError.notFound('Routine');
  await routines.completeRoutine(user.id, id, day);
  await logAudit(user.id, 'ROUTINE_COMPLETED', 'routine', id, { date: day });
  return ok(res, await trackerResponse(user.id, day), 'Routine done for today. Well done!');
});

router.get('/:id', async (req, res) => {
  return ok(res, await routineWithSteps(idParam(req.params.id), currentUser(req).id));
});

// Create a routine and all its steps in ONE transaction.
// If any step fails (e.g. an unknown product), the routine is not saved either.
router.post('/', async (req, res) => {
  const user = currentUser(req);
  const body = parse(createSchema, req.body);

  const id = await withTransaction(async (client) => {
    await ensureProductsAvailable(client, body.steps.map((s) => s.product_id));
    const routineId = await routines.create(client, user.id, body);
    await routines.insertSteps(client, routineId, body.steps);
    await logAudit(user.id, 'ROUTINE_CREATED', 'routine', routineId, { name: body.name, steps: body.steps.length }, client);
    return routineId;
  });
  return created(res, await routineWithSteps(id, user.id), 'Routine created');
});

// Update details; if steps are sent, replace the whole step list (same transaction).
router.put('/:id', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const body = parse(updateSchema, req.body);

  await withTransaction(async (client) => {
    if (!(await routines.lockForUser(client, id, user.id))) throw ApiError.notFound('Routine');
    await routines.update(client, id, body);
    if (body.steps) {
      await ensureProductsAvailable(client, body.steps.map((s) => s.product_id));
      await routines.deleteSteps(client, id);
      await routines.insertSteps(client, id, body.steps);
    }
    await logAudit(user.id, 'ROUTINE_UPDATED', 'routine', id, { name: body.name }, client);
  });
  return ok(res, await routineWithSteps(id, user.id), 'Routine updated');
});

router.delete('/:id', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const row = await routines.remove(id, user.id);
  if (!row) throw ApiError.notFound('Routine');
  await logAudit(user.id, 'ROUTINE_DELETED', 'routine', id, { name: row.name });
  return ok(res, row, 'Routine deleted');
});

// ---- Steps ----

// Add a step at the end.
router.post('/:id/products', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const step = parse(stepSchema, req.body);

  await withTransaction(async (client) => {
    // FOR UPDATE lock: two quick "add" clicks cannot both get the same next number.
    if (!(await routines.lockForUser(client, id, user.id))) throw ApiError.notFound('Routine');
    await ensureProductsAvailable(client, [step.product_id]);
    const next = await routines.nextStepOrder(client, id);
    if (next > 20) throw ApiError.badRequest('A routine can have at most 20 steps');
    await routines.insertSteps(client, id, [step], next);
  });
  return created(res, await routineWithSteps(id, user.id), 'Step added');
});

router.put('/:id/products/:routineProductId', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const stepId = idParam(req.params.routineProductId, 'routineProductId');
  const step = parse(stepSchema, req.body);

  await withTransaction(async (client) => {
    if (!(await routines.lockForUser(client, id, user.id))) throw ApiError.notFound('Routine');
    await ensureProductsAvailable(client, [step.product_id]);
    if (!(await routines.updateStep(client, id, stepId, step))) throw ApiError.notFound('Step');
  });
  return ok(res, await routineWithSteps(id, user.id), 'Step updated');
});

// Delete a step, then close the gap in numbering (both in one transaction).
router.delete('/:id/products/:routineProductId', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const stepId = idParam(req.params.routineProductId, 'routineProductId');

  await withTransaction(async (client) => {
    if (!(await routines.lockForUser(client, id, user.id))) throw ApiError.notFound('Routine');
    if (!(await routines.deleteStep(client, id, stepId))) throw ApiError.notFound('Step');
    await routines.renumberSteps(client, id);
  });
  return ok(res, await routineWithSteps(id, user.id), 'Step removed');
});

// Reorder: body { order: [stepId, stepId, ...] } listing every step once.
router.put('/:id/reorder', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const { order } = parse(reorderSchema, req.body);

  await withTransaction(async (client) => {
    if (!(await routines.lockForUser(client, id, user.id))) throw ApiError.notFound('Routine');
    const existing = await routines.stepIds(client, id);
    const same =
      existing.length === order.length &&
      new Set(order).size === order.length &&
      order.every((s) => existing.includes(s));
    if (!same) throw ApiError.badRequest('order must list every step of this routine exactly once');
    await routines.reorder(client, id, order);
    await logAudit(user.id, 'ROUTINE_REORDERED', 'routine', id, { order }, client);
  });
  return ok(res, await routineWithSteps(id, user.id), 'Steps reordered');
});

export default router;
