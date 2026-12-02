import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { optionalText, parse } from '../middleware/validate';
import * as ref from '../repositories/reference.repository';
import { logAudit } from '../utils/audit';
import { created, ok } from '../utils/http';

const router = Router();

router.get('/skin-types', async (_req, res) => ok(res, await ref.listSkinTypes()));
router.get('/skin-concerns', async (_req, res) => ok(res, await ref.listSkinConcerns()));
router.get('/ingredients', async (_req, res) => ok(res, await ref.listIngredients()));

const ingredientSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: optionalText(500),
});

router.post('/ingredients', requireAuth, requireAdmin, async (req, res) => {
  const body = parse(ingredientSchema, req.body);
  const ingredient = await ref.createIngredient(body.name, body.description);
  await logAudit(req.user!.id, 'INGREDIENT_CREATED', 'ingredient', ingredient!.id as number, { name: body.name });
  return created(res, ingredient, 'Ingredient added');
});

export default router;
