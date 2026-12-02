-- 007: Routines and their ordered steps.

CREATE TABLE routines (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          VARCHAR(150) NOT NULL CHECK (length(trim(name)) > 0),
  routine_type  VARCHAR(30) NOT NULL,
  description   TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT routines_type_check
    CHECK (routine_type IN ('MORNING', 'NIGHT', 'WEEKLY', 'CUSTOM'))
);

CREATE TRIGGER trg_routines_updated_at
  BEFORE UPDATE ON routines
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- routines <-> products (M:N) with an order for each step.
CREATE TABLE routine_products (
  id                  BIGSERIAL PRIMARY KEY,
  routine_id          BIGINT  NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  product_id          BIGINT  NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  step_order          INTEGER NOT NULL CHECK (step_order > 0),
  frequency           VARCHAR(100),
  usage_instructions  TEXT,
  notes               TEXT,

  -- No two steps share a position in one routine.
  -- DEFERRABLE lets a transaction swap step numbers and check only at COMMIT.
  CONSTRAINT routine_products_step_unique
    UNIQUE (routine_id, step_order) DEFERRABLE INITIALLY IMMEDIATE
);
