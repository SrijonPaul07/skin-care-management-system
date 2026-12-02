-- 001: Shared helper used by several tables.
-- Trigger function that sets updated_at to the current time on every UPDATE.
-- Attached to each table that has an updated_at column (see later migrations).

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
