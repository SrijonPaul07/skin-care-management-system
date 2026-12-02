import { z } from 'zod';
import { ApiError } from '../utils/http';

/** Validate input against a schema; throws a 400 with readable messages. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || 'body';
      if (!fields[key]) fields[key] = issue.message;
    }
    const first = Object.entries(fields)[0];
    throw ApiError.badRequest(first ? `${first[0]}: ${first[1]}` : 'Invalid input', fields);
  }
  return result.data;
}

/** Validates a positive integer route parameter such as :id. */
export function idParam(value: unknown, name = 'id'): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw ApiError.badRequest(`Invalid ${name}`);
  return n;
}

// Reusable field rules
export const rating = z.number().int().min(1, 'must be 1-5').max(5, 'must be 1-5');
export const optionalText = (max = 2000) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date (YYYY-MM-DD)');
