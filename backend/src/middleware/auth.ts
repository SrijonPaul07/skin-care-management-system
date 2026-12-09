import { NextFunction, Request, Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { queryOne } from '../db/pool';
import { ApiError } from '../utils/http';
import type { AuthUser } from '../types/express';

export const AUTH_COOKIE = 'scms_token';

interface TokenPayload {
  sub: string;
  role: 'USER' | 'ADMIN';
}

/** "Remember me" keeps the user logged in for 30 days instead of 1. */
export const REMEMBER_ME_DAYS = 30;

export function signToken(user: AuthUser, remember = false): string {
  const payload: TokenPayload = { sub: String(user.id), role: user.role };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: (remember ? `${REMEMBER_ME_DAYS}d` : env.JWT_EXPIRES_IN) as SignOptions['expiresIn'],
  });
}

/**
 * Cookie settings: httpOnly so page scripts can never read the token.
 * Without "remember me" it is a session cookie: it is deleted when the browser closes.
 */
export function authCookieOptions(remember = true) {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax' as const,
    path: '/',
    ...(remember ? { maxAge: REMEMBER_ME_DAYS * 24 * 60 * 60 * 1000 } : {}),
  };
}

/** Token from the httpOnly cookie, or from an "Authorization: Bearer" header. */
function readToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return (req.cookies?.[AUTH_COOKIE] as string | undefined) ?? null;
}

async function resolveUser(req: Request): Promise<AuthUser | null> {
  const token = readToken(req);
  if (!token) return null;

  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET) as unknown as TokenPayload;
  } catch {
    throw ApiError.unauthorized('Your session has expired. Please log in again.');
  }

  // Check the database too, so a deactivated user is locked out immediately
  // and a role change takes effect without waiting for the token to expire.
  const user = await queryOne<{ id: number; role: 'USER' | 'ADMIN'; is_active: boolean }>(
    'SELECT id, role, is_active FROM users WHERE id = $1',
    [Number(payload.sub)],
  );
  if (!user) throw ApiError.unauthorized('Account not found');
  if (!user.is_active) throw ApiError.forbidden('This account has been deactivated');
  return { id: user.id, role: user.role };
}

/** Route needs a logged-in user. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const user = await resolveUser(req);
  if (!user) throw ApiError.unauthorized();
  req.user = user;
  next();
}

/** Route works for visitors, but knows the user if one is logged in. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    req.user = (await resolveUser(req)) ?? undefined;
  } catch {
    req.user = undefined;
  }
  next();
}

/** Route needs an ADMIN. Use after requireAuth. */
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw ApiError.unauthorized();
  if (req.user.role !== 'ADMIN') throw ApiError.forbidden('Administrator access required');
  next();
}

/** The logged-in user (call only after requireAuth). */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
}
