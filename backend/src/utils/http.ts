import { Response } from 'express';

/** An error with an HTTP status that is safe to show to the client. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }

  static badRequest(message: string, details?: unknown) {
    return new ApiError(400, message, details);
  }
  static unauthorized(message = 'Please log in to continue') {
    return new ApiError(401, message);
  }
  static forbidden(message = 'You do not have permission to do this') {
    return new ApiError(403, message);
  }
  static notFound(what = 'Resource') {
    return new ApiError(404, `${what} not found`);
  }
  static conflict(message: string) {
    return new ApiError(409, message);
  }
}

/** Every successful response has the same shape: { success, message, data }. */
export function ok(res: Response, data: unknown, message = 'Operation successful', status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export function created(res: Response, data: unknown, message = 'Created successfully') {
  return ok(res, data, message, 201);
}

/** Reads ?page=&limit= and returns safe LIMIT/OFFSET values. */
export function pagination(q: Record<string, unknown>, defaultLimit = 20) {
  const page = Math.max(1, parseInt(String(q.page ?? '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(q.limit ?? defaultLimit), 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export function paged<T>(rows: (T & { total_count?: number })[], page: number, limit: number) {
  const total = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;
  const items = rows.map(({ total_count: _t, ...rest }) => rest);
  return { items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
