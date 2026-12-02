-- 006: Personal product cabinet: which catalog products a user owns/uses.

CREATE TABLE user_products (
  id              BIGSERIAL PRIMARY KEY,
  user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- RESTRICT: a product in someone's history cannot be hard-deleted.
  product_id      BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  start_date      DATE,
  end_date        DATE,
  status          VARCHAR(30) NOT NULL DEFAULT 'CURRENT',
  frequency       VARCHAR(100),
  personal_notes  TEXT,
  rating          INTEGER CHECK (rating BETWEEN 1 AND 5),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT user_products_status_check
    CHECK (status IN ('CURRENT', 'FINISHED', 'PAUSED', 'DISCONTINUED')),
  CONSTRAINT user_products_dates_check
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
