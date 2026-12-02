-- 009: Appointment requests. Slots are every 30 minutes from 09:00 to 16:30.

CREATE TABLE appointments (
  id                BIGSERIAL PRIMARY KEY,
  user_id           BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  appointment_date  DATE   NOT NULL,
  appointment_time  TIME   NOT NULL,
  reason            TEXT   NOT NULL CHECK (length(trim(reason)) > 0),
  notes             TEXT,
  status            VARCHAR(30) NOT NULL DEFAULT 'REQUESTED',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT appointments_status_check
    CHECK (status IN ('REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
  CONSTRAINT appointments_slot_check
    CHECK (appointment_time BETWEEN TIME '09:00' AND TIME '16:30'
           AND EXTRACT(MINUTE FROM appointment_time) IN (0, 30)
           AND EXTRACT(SECOND FROM appointment_time) = 0)
);

-- No double booking: a slot can be held by only one appointment that is not
-- cancelled. A partial unique index enforces this; cancelled rows are ignored.
CREATE UNIQUE INDEX uq_appointments_active_slot
  ON appointments (appointment_date, appointment_time)
  WHERE status <> 'CANCELLED';

CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON appointments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Reject requests for a date/time that has already passed.
-- Fires on INSERT and when the date or time is changed, so historical
-- (COMPLETED) appointments can still have their status updated.
CREATE OR REPLACE FUNCTION check_appointment_not_in_past()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IN ('REQUESTED', 'CONFIRMED')
     AND (NEW.appointment_date + NEW.appointment_time) < LOCALTIMESTAMP THEN
    RAISE EXCEPTION 'Appointment date and time must be in the future'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_appointments_not_in_past
  BEFORE INSERT OR UPDATE OF appointment_date, appointment_time ON appointments
  FOR EACH ROW EXECUTE FUNCTION check_appointment_not_in_past();
