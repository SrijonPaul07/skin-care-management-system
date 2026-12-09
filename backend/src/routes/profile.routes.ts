import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../db/pool';
import { currentUser, requireAuth } from '../middleware/auth';
import { optionalText, parse } from '../middleware/validate';
import * as profile from '../repositories/profile.repository';
import { logAudit } from '../utils/audit';
import { ApiError, ok } from '../utils/http';

const router = Router();
router.use(requireAuth);

const profileSchema = z.object({
  skin_type_id: z.number().int().positive().nullable(),
  notes: optionalText(2000),
});

const concernsSchema = z.object({
  concerns: z
    .array(
      z.object({
        concern_id: z.number().int().positive(),
        severity: z.number().int().min(1, 'severity must be 1-5').max(5, 'severity must be 1-5'),
        notes: optionalText(500),
      }),
    )
    .max(20),
});

const money = z.number().min(0, 'cannot be negative').max(100000);
const quizSchema = z
  .object({
    skin_type_id: z.number().int().positive(),
    concern_ids: z.array(z.number().int().positive()).max(20).default([]),
    sensitivity: z.enum(['LOW', 'MEDIUM', 'HIGH']),
    primary_goal: z.enum(['CLEAR_SKIN', 'GLOW', 'HYDRATION_REPAIR', 'OIL_CONTROL']),
    budget_min: money,
    budget_max: money,
    // Optional: the quiz may also update the allergy list.
    allergy_ids: z.array(z.number().int().positive()).max(50).optional(),
  })
  .refine((q) => q.budget_min <= q.budget_max, {
    message: 'minimum cannot be more than maximum',
    path: ['budget_min'],
  });

const allergiesSchema = z.object({
  ingredient_ids: z.array(z.number().int().positive()).max(50),
});

/** Profile + concerns + allergies in one response. */
async function fullProfile(userId: number) {
  const [p, concerns, allergies] = await Promise.all([
    profile.getProfile(userId),
    profile.getConcerns(userId),
    profile.getAllergies(userId),
  ]);
  return { profile: p, concerns, allergies };
}

router.get('/', async (req, res) => ok(res, await fullProfile(currentUser(req).id)));

// POST and PUT both save the profile (create if missing, otherwise update).
async function saveProfile(req: import('express').Request, res: import('express').Response) {
  const user = currentUser(req);
  const body = parse(profileSchema, req.body);
  await profile.upsertProfile(user.id, body.skin_type_id, body.notes);
  await logAudit(user.id, 'PROFILE_UPDATED', 'skin_profile', user.id, { skin_type_id: body.skin_type_id });
  return ok(res, await fullProfile(user.id), 'Profile saved');
}
router.post('/', saveProfile);
router.put('/', saveProfile);

// POST /api/profile/quiz : the Glowwy skin quiz. Profile, concerns and allergies
// are saved in ONE transaction, so a failed step leaves the old profile untouched.
router.post('/quiz', async (req, res) => {
  const user = currentUser(req);
  const body = parse(quizSchema, req.body);
  const concernIds = [...new Set(body.concern_ids)];
  await withTransaction(async (client) => {
    await profile.saveQuiz(client, user.id, body);
    await profile.replaceConcernsKeepingSeverity(client, user.id, concernIds);
    if (body.allergy_ids) await profile.replaceAllergies(client, user.id, [...new Set(body.allergy_ids)]);
    await logAudit(
      user.id,
      'SKIN_QUIZ_COMPLETED',
      'skin_profile',
      user.id,
      { skin_type_id: body.skin_type_id, concerns: concernIds.length, goal: body.primary_goal },
      client,
    );
  }, user.id);
  return ok(res, await fullProfile(user.id), 'Your skin profile is ready');
});

router.get('/concerns', async (req, res) => ok(res, await profile.getConcerns(currentUser(req).id)));

router.put('/concerns', async (req, res) => {
  const user = currentUser(req);
  const body = parse(concernsSchema, req.body);
  const ids = body.concerns.map((c) => c.concern_id);
  if (new Set(ids).size !== ids.length) throw ApiError.badRequest('Each concern can only be listed once');

  // Delete + re-insert in one transaction: the list is never half-updated.
  await withTransaction((client) => profile.replaceConcerns(client, user.id, body.concerns));
  await logAudit(user.id, 'CONCERNS_UPDATED', 'skin_profile', user.id, { count: ids.length });
  return ok(res, await profile.getConcerns(user.id), 'Concerns saved');
});

router.get('/allergies', async (req, res) => ok(res, await profile.getAllergies(currentUser(req).id)));

router.put('/allergies', async (req, res) => {
  const user = currentUser(req);
  const body = parse(allergiesSchema, req.body);
  const ids = [...new Set(body.ingredient_ids)];
  await withTransaction((client) => profile.replaceAllergies(client, user.id, ids));
  await logAudit(user.id, 'ALLERGIES_UPDATED', 'skin_profile', user.id, { count: ids.length });
  return ok(res, await profile.getAllergies(user.id), 'Allergies saved');
});

export default router;
