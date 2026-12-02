import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../db/pool';
import { currentUser, requireAuth } from '../middleware/auth';
import { idParam, isoDate, optionalText, parse } from '../middleware/validate';
import * as appointments from '../repositories/appointments.repository';
import { logAudit } from '../utils/audit';
import { ApiError, created, ok, paged, pagination } from '../utils/http';

const router = Router();
router.use(requireAuth);

const STATUSES = ['REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;
type Status = (typeof STATUSES)[number];

/** Allowed status changes. COMPLETED and CANCELLED are final. */
const ADMIN_TRANSITIONS: Record<Status, Status[]> = {
  REQUESTED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};
const USER_TRANSITIONS: Record<Status, Status[]> = {
  REQUESTED: ['CANCELLED'],
  CONFIRMED: ['CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const appointmentSchema = z.object({
  appointment_date: isoDate,
  appointment_time: z.string().regex(/^([01]\d|2[0-3]):(00|30)$/, 'must be a half-hour time such as 10:30'),
  reason: z.string().trim().min(3, 'must be at least 3 characters').max(1000),
  notes: optionalText(2000),
});

const listQuery = z.object({
  status: z.enum(STATUSES).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  q: z.string().trim().max(100).optional(),
});

// Users see their own appointments; admins see everyone's and can search by user.
router.get('/', async (req, res) => {
  const user = currentUser(req);
  const q = parse(listQuery, req.query);
  const { page, limit, offset } = pagination(req.query, 20);
  const rows = await appointments.list({
    userId: user.role === 'ADMIN' ? null : user.id,
    status: q.status ?? null,
    from: q.from ?? null,
    to: q.to ?? null,
    search: user.role === 'ADMIN' ? (q.q ?? null) : null,
    limit,
    offset,
  });
  return ok(res, paged(rows, page, limit));
});

// GET /api/appointments/available-slots?date=YYYY-MM-DD
router.get('/available-slots', async (req, res) => {
  const { date } = parse(z.object({ date: isoDate }), req.query);
  const rows = await appointments.availableSlots(date);
  return ok(res, rows.map((r) => r.slot));
});

router.get('/:id', async (req, res) => {
  const user = currentUser(req);
  const row = await appointments.findById(idParam(req.params.id));
  if (!row || (user.role !== 'ADMIN' && row.user_id !== user.id)) throw ApiError.notFound('Appointment');
  return ok(res, row);
});

// The database enforces the rules: the trigger rejects past times and the
// partial unique index rejects a slot that is already booked.
router.post('/', async (req, res) => {
  const user = currentUser(req);
  const b = parse(appointmentSchema, req.body);
  const row = await appointments.create(user.id, {
    date: b.appointment_date,
    time: b.appointment_time,
    reason: b.reason,
    notes: b.notes,
  });
  await logAudit(user.id, 'APPOINTMENT_CREATED', 'appointment', row!.id, {
    date: b.appointment_date,
    time: b.appointment_time,
  });
  return created(res, await appointments.findById(row!.id), 'Appointment requested');
});

// Users can change their own request while it is still REQUESTED.
router.put('/:id', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const b = parse(appointmentSchema, req.body);
  const row = await appointments.updateRequest(id, user.id, {
    date: b.appointment_date,
    time: b.appointment_time,
    reason: b.reason,
    notes: b.notes,
  });
  if (!row) throw ApiError.badRequest('Only your own appointments that are still "Requested" can be changed');
  await logAudit(user.id, 'APPOINTMENT_UPDATED', 'appointment', id);
  return ok(res, await appointments.findById(id), 'Appointment updated');
});

// Admin: confirm / complete / cancel. User: cancel their own.
router.patch('/:id/status', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const { status } = parse(z.object({ status: z.enum(STATUSES) }), req.body);

  await withTransaction(async (client) => {
    const appt = await appointments.lockById(client, id);
    if (!appt || (user.role !== 'ADMIN' && appt.user_id !== user.id)) throw ApiError.notFound('Appointment');

    const allowed = (user.role === 'ADMIN' ? ADMIN_TRANSITIONS : USER_TRANSITIONS)[appt.status as Status];
    if (!allowed.includes(status)) {
      throw user.role !== 'ADMIN' && status !== 'CANCELLED'
        ? ApiError.forbidden('Only an administrator can change this status')
        : ApiError.badRequest(`Cannot change an appointment from ${appt.status} to ${status}`);
    }
    // The audit trigger reads the acting user id set by withTransaction.
    await appointments.setStatus(client, id, status);
  }, user.id);

  return ok(res, await appointments.findById(id), `Appointment ${status.toLowerCase()}`);
});

export default router;
