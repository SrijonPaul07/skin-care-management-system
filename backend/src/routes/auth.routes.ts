import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env';
import { withTransaction } from '../db/pool';
import { AUTH_COOKIE, authCookieOptions, currentUser, requireAuth, signToken } from '../middleware/auth';
import { isoDate, optionalText, parse } from '../middleware/validate';
import * as users from '../repositories/users.repository';
import { logAudit } from '../utils/audit';
import { ApiError, created, ok } from '../utils/http';

const router = Router();

// Slow down password guessing: at most 30 FAILED attempts per 15 minutes per IP.
// Successful logins are not counted, so many students demoing from one network
// (or requests arriving through the frontend proxy) are not locked out.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 30,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please wait a few minutes and try again.' },
});

const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'must be at least 2 characters').max(100),
  email: z.string().trim().toLowerCase().pipe(z.email('must be a valid email')),
  password: z
    .string()
    .min(8, 'must be at least 8 characters')
    .max(72, 'must be at most 72 characters')
    .regex(/[A-Za-z]/, 'must contain a letter')
    .regex(/[0-9]/, 'must contain a number'),
  phone: optionalText(30),
  date_of_birth: isoDate.optional().nullable(),
  gender: z.enum(['FEMALE', 'MALE', 'OTHER']).optional().nullable(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'is required'),
  password: z.string().min(1, 'is required'),
});

router.post('/register', authLimiter, async (req, res) => {
  const body = parse(registerSchema, req.body);
  if (body.date_of_birth && body.date_of_birth >= new Date().toISOString().slice(0, 10)) {
    throw ApiError.badRequest('date_of_birth: must be in the past');
  }

  const passwordHash = await bcrypt.hash(body.password, 10);

  // Insert the user and the audit row together.
  const user = await withTransaction(async (client) => {
    const u = await users.create(
      {
        fullName: body.full_name,
        email: body.email,
        passwordHash,
        phone: body.phone,
        dateOfBirth: body.date_of_birth ?? null,
        gender: body.gender ?? null,
      },
      client,
    );
    await logAudit(u!.id, 'USER_REGISTERED', 'user', u!.id, null, client);
    return u!;
  });

  res.cookie(AUTH_COOKIE, signToken(user), authCookieOptions());
  return created(res, { user }, 'Account created');
});

router.post('/login', authLimiter, async (req, res) => {
  const body = parse(loginSchema, req.body);
  const found = await users.findByEmailWithHash(body.email);

  // Same message for "no such email" and "wrong password", so attackers
  // cannot discover which emails are registered.
  const valid = found ? await bcrypt.compare(body.password, found.password_hash) : false;
  if (!found || !valid) throw ApiError.unauthorized('Incorrect email or password');
  if (!found.is_active) throw ApiError.forbidden('This account has been deactivated');

  const { password_hash: _hash, ...user } = found;
  await logAudit(user.id, 'USER_LOGIN', 'user', user.id);

  res.cookie(AUTH_COOKIE, signToken(user), authCookieOptions());
  return ok(res, { user }, 'Logged in');
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await users.findById(currentUser(req).id);
  if (!user) throw ApiError.notFound('User');
  return ok(res, { user });
});

router.post('/logout', (_req, res) => {
  const { maxAge: _m, ...opts } = authCookieOptions();
  res.clearCookie(AUTH_COOKIE, opts);
  return ok(res, null, 'Logged out');
});

export default router;
