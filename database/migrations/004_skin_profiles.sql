-- 004: A user's skin profile (1:1), concerns (M:N) and allergies (M:N).

-- One profile per user: the UNIQUE on user_id makes this a 1:1 relationship.
CREATE TABLE skin_profiles (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  skin_type_id  BIGINT REFERENCES skin_types(id) ON DELETE RESTRICT,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER trg_skin_profiles_updated_at
  BEFORE UPDATE ON skin_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Junction table: users <-> skin_concerns, with a severity for each pair.
CREATE TABLE user_skin_concerns (
  user_id     BIGINT  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  concern_id  BIGINT  NOT NULL REFERENCES skin_concerns(id) ON DELETE RESTRICT,
  severity    INTEGER NOT NULL DEFAULT 3 CHECK (severity BETWEEN 1 AND 5),
  notes       TEXT,
  PRIMARY KEY (user_id, concern_id)
);

-- Junction table: users <-> ingredients they react to.
-- Used by fn_allergy_conflicts() to warn about products.
CREATE TABLE user_allergies (
  user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ingredient_id  BIGINT NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, ingredient_id)
);
