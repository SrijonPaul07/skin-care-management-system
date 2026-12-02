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
