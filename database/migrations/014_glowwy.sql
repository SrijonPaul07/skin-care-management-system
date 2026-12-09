-- Glowwy features: skin quiz, product details, wishlist, cart and orders,
-- daily routine tracking, skin journal (mood, photo, clinic review) and assistant chat.

-- ---------- Skin quiz answers (one profile per user, so they live on skin_profiles) ----------
ALTER TABLE skin_profiles
  ADD COLUMN sensitivity       VARCHAR(10),
  ADD COLUMN primary_goal      VARCHAR(30),
  ADD COLUMN budget_min        NUMERIC(10, 2),
  ADD COLUMN budget_max        NUMERIC(10, 2),
  ADD COLUMN quiz_completed_at TIMESTAMPTZ,
  ADD CONSTRAINT skin_profiles_sensitivity_check
    CHECK (sensitivity IS NULL OR sensitivity IN ('LOW', 'MEDIUM', 'HIGH')),
  ADD CONSTRAINT skin_profiles_goal_check
    CHECK (primary_goal IS NULL OR primary_goal IN ('CLEAR_SKIN', 'GLOW', 'HYDRATION_REPAIR', 'OIL_CONTROL')),
  ADD CONSTRAINT skin_profiles_budget_check
    CHECK (budget_min IS NULL OR budget_max IS NULL OR (budget_min >= 0 AND budget_min <= budget_max));

-- ---------- Login by phone: a phone number may belong to only one account ----------
CREATE UNIQUE INDEX uq_users_phone ON users (phone) WHERE phone IS NOT NULL;

-- ---------- Product details ----------
ALTER TABLE products
  ADD COLUMN size_label      VARCHAR(30),
  ADD COLUMN precautions     TEXT,
  ADD COLUMN stock_quantity  INTEGER NOT NULL DEFAULT 50,
  ADD CONSTRAINT products_stock_check CHECK (stock_quantity >= 0);

-- Which concerns a product is "best for" (many-to-many).
CREATE TABLE product_concerns (
  product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  concern_id  BIGINT NOT NULL REFERENCES skin_concerns(id) ON DELETE RESTRICT,
  PRIMARY KEY (product_id, concern_id)
);
CREATE INDEX idx_product_concerns_concern ON product_concerns (concern_id);

-- ---------- Wishlist ----------
CREATE TABLE wishlist_items (
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id)
);

-- ---------- Cart and orders (cash on delivery; no online payment) ----------
CREATE TABLE cart_items (
  user_id     BIGINT  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  BIGINT  NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 10),
  added_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE orders (
  id                BIGSERIAL PRIMARY KEY,
  user_id           BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status            VARCHAR(20) NOT NULL DEFAULT 'PLACED',
  total_amount      NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  shipping_name     VARCHAR(100) NOT NULL CHECK (length(trim(shipping_name)) > 0),
  shipping_phone    VARCHAR(30)  NOT NULL CHECK (length(trim(shipping_phone)) > 0),
  shipping_address  TEXT         NOT NULL CHECK (length(trim(shipping_address)) > 0),
  payment_method    VARCHAR(30)  NOT NULL DEFAULT 'CASH_ON_DELIVERY',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT orders_status_check
    CHECK (status IN ('PLACED', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED')),
  CONSTRAINT orders_payment_check CHECK (payment_method IN ('CASH_ON_DELIVERY'))
);
CREATE INDEX idx_orders_user   ON orders (user_id, created_at DESC);
CREATE INDEX idx_orders_status ON orders (status);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- unit_price is copied at checkout, so later price changes never alter old orders.
CREATE TABLE order_items (
  order_id    BIGINT  NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id  BIGINT  NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity    INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  unit_price  NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  PRIMARY KEY (order_id, product_id)
);
CREATE INDEX idx_order_items_product ON order_items (product_id);

-- Audit every order status change, like appointments.
CREATE OR REPLACE FUNCTION log_order_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
    VALUES (
      NULLIF(current_setting('app.current_user_id', true), '')::BIGINT,
      'ORDER_STATUS_CHANGED', 'order', NEW.id,
      jsonb_build_object('from', OLD.status, 'to', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_orders_audit_status
  AFTER UPDATE OF status ON orders
  FOR EACH ROW EXECUTE FUNCTION log_order_status_change();

-- ---------- Daily routine tracking: one row = one step ticked on one day ----------
CREATE TABLE routine_step_logs (
  routine_product_id  BIGINT NOT NULL REFERENCES routine_products(id) ON DELETE CASCADE,
  log_date            DATE   NOT NULL,
  completed_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (routine_product_id, log_date)
);
CREATE INDEX idx_routine_step_logs_date ON routine_step_logs (log_date);

-- ---------- Skin journal: extra fields on progress_records ----------
ALTER TABLE progress_records
  ADD COLUMN mood              VARCHAR(20),
  ADD COLUMN irritation_level  INTEGER,
  ADD COLUMN review_requested  BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN flag_status       VARCHAR(20) NOT NULL DEFAULT 'NONE',
  ADD COLUMN flag_reason       TEXT,
  ADD COLUMN reviewed_by       BIGINT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN reviewed_at       TIMESTAMPTZ,
  ADD COLUMN review_note       TEXT,
  ADD CONSTRAINT progress_mood_check
    CHECK (mood IS NULL OR mood IN ('HAPPY', 'IRRITATED', 'DRY', 'CALM')),
  ADD CONSTRAINT progress_irritation_check
    CHECK (irritation_level IS NULL OR irritation_level BETWEEN 1 AND 5),
  ADD CONSTRAINT progress_flag_check
    CHECK (flag_status IN ('NONE', 'FLAGGED', 'REVIEWED'));

CREATE INDEX idx_progress_flagged ON progress_records (flag_status) WHERE flag_status = 'FLAGGED';

-- Journal moderation: an entry is flagged for the clinic when the user asks for a review,
-- or reports high irritation or severe acne. Flagging happens in the database, so every
-- way of saving an entry is covered.
CREATE OR REPLACE FUNCTION flag_journal_entry()
RETURNS TRIGGER AS $$
DECLARE
  reasons TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF NEW.review_requested THEN reasons := array_append(reasons, 'User asked for a review'); END IF;
  IF NEW.irritation_level >= 4 THEN reasons := array_append(reasons, 'High irritation'); END IF;
  IF NEW.acne_severity >= 5 THEN reasons := array_append(reasons, 'Severe acne'); END IF;

  IF array_length(reasons, 1) > 0 THEN
    -- Re-flag a reviewed entry only if the answers that matter changed.
    IF TG_OP = 'INSERT' OR OLD.flag_status = 'NONE'
       OR (OLD.flag_status = 'REVIEWED' AND (
             NEW.review_requested AND NOT OLD.review_requested
             OR NEW.irritation_level IS DISTINCT FROM OLD.irritation_level
             OR NEW.acne_severity IS DISTINCT FROM OLD.acne_severity)) THEN
      NEW.flag_status := 'FLAGGED';
      NEW.flag_reason := array_to_string(reasons, ', ');
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
      NEW.review_note := NULL;
    END IF;
  ELSIF NEW.flag_status = 'FLAGGED' THEN
    -- Nothing worrying any more: clear a flag nobody has reviewed yet.
    NEW.flag_status := 'NONE';
    NEW.flag_reason := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_progress_flag
  BEFORE INSERT OR UPDATE OF review_requested, irritation_level, acne_severity ON progress_records
  FOR EACH ROW EXECUTE FUNCTION flag_journal_entry();

-- Progress photo stored in the database (small, resized in the browser first).
CREATE TABLE progress_photos (
  progress_record_id  BIGINT PRIMARY KEY REFERENCES progress_records(id) ON DELETE CASCADE,
  mime_type           VARCHAR(30) NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data                BYTEA NOT NULL CHECK (octet_length(data) <= 400000),
  uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------- Glowwy Assistant chat history ----------
CREATE TABLE chat_messages (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        VARCHAR(10) NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
  content     TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 4000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_chat_messages_user ON chat_messages (user_id, id);

-- ---------- Views ----------
-- Catalog view gains size, stock, concerns, a popularity rank and a badge.
-- DROP + CREATE because the column list changes.
DROP VIEW vw_product_catalog;
CREATE VIEW vw_product_catalog AS
SELECT
  p.id,
  p.name,
  p.brand,
  p.description,
  p.usage_instructions,
  p.precautions,
  p.size_label,
  p.stock_quantity,
  p.price,
  p.is_active,
  p.category_id,
  c.name AS category_name,
  COALESCE((SELECT string_agg(st.name, ', ' ORDER BY st.name)
            FROM product_skin_types pst
            JOIN skin_types st ON st.id = pst.skin_type_id
            WHERE pst.product_id = p.id), '') AS skin_types,
  COALESCE((SELECT string_agg(i.name, ', ' ORDER BY pi.is_key_ingredient DESC, i.name)
            FROM product_ingredients pi
            JOIN ingredients i ON i.id = pi.ingredient_id
            WHERE pi.product_id = p.id), '') AS ingredients,
  COALESCE((SELECT string_agg(sc.name, ', ' ORDER BY sc.name)
            FROM product_concerns pc
            JOIN skin_concerns sc ON sc.id = pc.concern_id
            WHERE pc.product_id = p.id), '') AS concerns,
  (SELECT COUNT(DISTINCT up.user_id)
   FROM user_products up WHERE up.product_id = p.id) AS user_count,
  (SELECT ROUND(AVG(up.rating), 1)
   FROM user_products up WHERE up.product_id = p.id) AS avg_rating,
  (SELECT COALESCE(SUM(oi.quantity), 0)
   FROM order_items oi JOIN orders o ON o.id = oi.order_id
   WHERE oi.product_id = p.id AND o.status <> 'CANCELLED') AS units_sold,
  p.created_at,
  p.updated_at
FROM products p
JOIN product_categories c ON c.id = p.category_id;

CREATE OR REPLACE VIEW vw_admin_stats AS
SELECT
  (SELECT COUNT(*) FROM users WHERE role = 'USER')                    AS total_users,
  (SELECT COUNT(*) FROM users WHERE role = 'USER' AND is_active)      AS active_users,
  (SELECT COUNT(*) FROM products)                                     AS total_products,
  (SELECT COUNT(*) FROM products WHERE is_active)                     AS active_products,
  (SELECT COUNT(*) FROM product_categories)                           AS total_categories,
  (SELECT COUNT(*) FROM appointments)                                 AS total_appointments,
  (SELECT COUNT(*) FROM appointments WHERE status = 'REQUESTED')      AS pending_appointments,
  (SELECT COUNT(*) FROM routines WHERE is_active)                     AS active_routines,
  (SELECT COUNT(*) FROM users
   WHERE created_at >= CURRENT_DATE - INTERVAL '7 days')              AS new_users_last_7_days,
  (SELECT COUNT(*) FROM orders)                                       AS total_orders,
  (SELECT COUNT(*) FROM orders WHERE status = 'PLACED')               AS pending_orders,
  (SELECT COALESCE(SUM(total_amount), 0) FROM orders
   WHERE status <> 'CANCELLED')                                       AS total_revenue,
  (SELECT COUNT(*) FROM progress_records WHERE flag_status = 'FLAGGED') AS flagged_journal_entries,
  (SELECT COUNT(*) FROM products WHERE is_active AND stock_quantity < 5) AS low_stock_products;
