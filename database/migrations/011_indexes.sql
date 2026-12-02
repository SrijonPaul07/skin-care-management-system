-- 011: Indexes for the queries the app runs most.
-- (Primary keys and UNIQUE constraints already create their own indexes,
--  e.g. users.email, so they are not repeated here.)

-- Foreign keys used in joins and "WHERE user_id = $1" filters.
CREATE INDEX idx_products_category        ON products (category_id);
CREATE INDEX idx_user_products_user       ON user_products (user_id);
CREATE INDEX idx_user_products_product    ON user_products (product_id);
CREATE INDEX idx_routines_user            ON routines (user_id);
CREATE INDEX idx_routine_products_product ON routine_products (product_id);
CREATE INDEX idx_appointments_user        ON appointments (user_id, appointment_date);
CREATE INDEX idx_audit_logs_user          ON audit_logs (user_id);

-- Reverse lookups on junction tables (the PK covers the first column only).
CREATE INDEX idx_product_ingredients_ingredient ON product_ingredients (ingredient_id);
CREATE INDEX idx_product_skin_types_type        ON product_skin_types (skin_type_id);
CREATE INDEX idx_user_allergies_ingredient      ON user_allergies (ingredient_id);

-- Search and filter.
CREATE INDEX idx_products_name_lower  ON products (lower(name));
CREATE INDEX idx_products_active      ON products (is_active);
CREATE INDEX idx_appointments_status  ON appointments (status);
CREATE INDEX idx_audit_logs_created   ON audit_logs (created_at DESC);

-- progress_records(user_id, recorded_date) is already indexed by the
-- progress_one_per_day UNIQUE constraint, which serves the history chart.
