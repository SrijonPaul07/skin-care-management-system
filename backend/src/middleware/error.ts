import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { ApiError } from '../utils/http';

/** Friendly messages for PostgreSQL constraint names. */
const constraintMessages: Record<string, string> = {
  users_email_key: 'An account with this email already exists',
  uq_users_phone: 'An account with this phone number already exists',
  cart_items_quantity_check: 'Quantity must be between 1 and 10',
  products_stock_check: 'Not enough stock for this product',
  skin_profiles_budget_check: 'The minimum budget cannot be more than the maximum',
  uq_appointments_active_slot: 'That time slot is already booked. Please choose another time.',
  routine_products_step_unique: 'Two steps cannot have the same position in a routine',
  progress_one_per_day: 'You already have a progress record for this date',
  products_name_brand_unique: 'A product with this name and brand already exists',
  product_categories_name_key: 'A category with this name already exists',
  ingredients_name_key: 'An ingredient with this name already exists',
  user_products_dates_check: 'End date cannot be before start date',
  appointments_slot_check: 'Appointments are every 30 minutes between 09:00 and 16:30',
};

interface PgError extends Error {
  code?: string;
  constraint?: string;
  detail?: string;
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found` });
}

// Express recognises error handlers by their four arguments.
export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      success: false,
      message: err.message,
      ...(err.details ? { error: err.details } : {}),
    });
  }

  // Malformed JSON body
  if ((err as { type?: string }).type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Request body is not valid JSON' });
  }

  // Errors raised by PostgreSQL constraints and triggers -> clear 4xx responses.
  const pg = err as PgError;
  if (pg.code) {
    const friendly = pg.constraint ? constraintMessages[pg.constraint] : undefined;
    switch (pg.code) {
      case '23505': // unique_violation
        return res.status(409).json({ success: false, message: friendly ?? 'This record already exists' });
      case '23503': // foreign_key_violation
      case '23001': // restrict_violation (ON DELETE RESTRICT)
        return res.status(409).json({
          success: false,
          message: friendly ?? 'This record is linked to other data, or refers to something that does not exist',
        });
      case '23514': // check_violation (CHECK constraint or RAISE in a trigger)
        return res.status(400).json({ success: false, message: friendly ?? pg.message });
      case '23502': // not_null_violation
        return res.status(400).json({ success: false, message: 'A required field is missing' });
      case '22P02': // invalid_text_representation
      case '22007': // invalid_datetime_format
      case '22008': // datetime_field_overflow
        return res.status(400).json({ success: false, message: 'One of the values has an invalid format' });
    }
  }

  // Anything else is unexpected: log it, but never send internals to the client.
  console.error(err);
  return res.status(500).json({
    success: false,
    message: 'Something went wrong. Please try again.',
    ...(env.isProduction ? {} : { error: err.message }),
  });
}
