-- 008: Self-reported skin progress. Scores are 1 (very low) to 5 (very high).
-- These are user observations, not medical measurements.

CREATE TABLE progress_records (
  id                       BIGSERIAL PRIMARY KEY,
  user_id                  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recorded_date            DATE   NOT NULL DEFAULT CURRENT_DATE,
  acne_severity            INTEGER CHECK (acne_severity BETWEEN 1 AND 5),
  dryness_level            INTEGER CHECK (dryness_level BETWEEN 1 AND 5),
  oiliness_level           INTEGER CHECK (oiliness_level BETWEEN 1 AND 5),
  redness_level            INTEGER CHECK (redness_level BETWEEN 1 AND 5),
  overall_condition_score  INTEGER NOT NULL CHECK (overall_condition_score BETWEEN 1 AND 5),
  image_url                TEXT,
  notes                    TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  -- One record per user per day keeps the history chart clean.
  CONSTRAINT progress_one_per_day UNIQUE (user_id, recorded_date)
);
