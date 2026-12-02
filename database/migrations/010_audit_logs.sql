-- 010: Audit log of important actions.
-- Rows are written by the API and by the trigger below. Never store secrets here.

CREATE TABLE audit_logs (
  id           BIGSERIAL PRIMARY KEY,
  -- SET NULL keeps the log row if the user is ever removed.
  user_id      BIGINT REFERENCES users(id) ON DELETE SET NULL,
  action       VARCHAR(100) NOT NULL,
  entity_type  VARCHAR(100),
  entity_id    BIGINT,
  details      JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Trigger: log every appointment status change automatically.
-- The API stores the acting user's id in the session setting app.current_user_id
-- (SELECT set_config('app.current_user_id', '12', true)) inside its transaction.
CREATE OR REPLACE FUNCTION log_appointment_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
    VALUES (
      NULLIF(current_setting('app.current_user_id', true), '')::BIGINT,
      'APPOINTMENT_STATUS_CHANGED',
      'appointment',
      NEW.id,
      jsonb_build_object('from', OLD.status, 'to', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_appointments_audit_status
  AFTER UPDATE OF status ON appointments
  FOR EACH ROW EXECUTE FUNCTION log_appointment_status_change();
