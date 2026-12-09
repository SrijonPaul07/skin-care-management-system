import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { query, queryOne } from '../db/pool';
import { currentUser, requireAuth } from '../middleware/auth';
import { parse } from '../middleware/validate';
import * as assistant from '../services/assistant.service';
import { created, ok } from '../utils/http';

const router = Router();
router.use(requireAuth);

const SUGGESTIONS = ['What moisturizer fits my budget?', 'How do I layer products?', 'What ingredients should I avoid?'];

// Each message can call a paid AI model, so limit how fast one user can send.
const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 15,
  keyGenerator: (req) => `user-${req.user?.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'You are sending messages too quickly. Please wait a minute.' },
});

router.get('/messages', async (req, res) => {
  const rows = await query(
    `SELECT id, role, content, created_at FROM (
       SELECT id, role, content, created_at FROM chat_messages
       WHERE user_id = $1 ORDER BY id DESC LIMIT 100
     ) recent ORDER BY id`,
    [currentUser(req).id],
  );
  return ok(res, { messages: rows, suggestions: SUGGESTIONS, mode: assistant.currentMode(), disclaimer: assistant.DISCLAIMER });
});

router.post('/messages', messageLimiter, async (req, res) => {
  const user = currentUser(req);
  const { content } = parse(
    z.object({ content: z.string().trim().min(1, 'type a message').max(1000, 'must be at most 1000 characters') }),
    req.body,
  );

  // Save the question first, so it is part of the history the assistant reads.
  const question = await queryOne(
    `INSERT INTO chat_messages (user_id, role, content) VALUES ($1, 'USER', $2)
     RETURNING id, role, content, created_at`,
    [user.id, content],
  );
  const answer = await assistant.reply(user.id, content);
  const saved = await queryOne(
    `INSERT INTO chat_messages (user_id, role, content) VALUES ($1, 'ASSISTANT', $2)
     RETURNING id, role, content, created_at`,
    [user.id, answer.text],
  );
  return created(res, { question, answer: saved, mode: answer.provider }, 'Reply ready');
});

router.delete('/messages', async (req, res) => {
  await query('DELETE FROM chat_messages WHERE user_id = $1', [currentUser(req).id]);
  return ok(res, null, 'Chat cleared');
});

export default router;
