-- 005: Product catalog. Ingredients and suitable skin types are separate
-- junction tables instead of comma-separated text (1NF).

CREATE TABLE products (
  id                  BIGSERIAL PRIMARY KEY,
  category_id         BIGINT NOT NULL REFERENCES product_categories(id) ON DELETE RESTRICT,
  name                VARCHAR(150) NOT NULL CHECK (length(trim(name)) > 0),
  brand               VARCHAR(100),
  description         TEXT,
  usage_instructions  TEXT,
  price               NUMERIC(10, 2) CHECK (price IS NULL OR price >= 0),
  -- Soft delete: products referenced by user history are deactivated, not deleted.
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT products_name_brand_unique UNIQUE (name, brand)
);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- products <-> ingredients (M:N). The composite primary key stops duplicates.
-- is_key_ingredient depends on the whole key (product AND ingredient): 2NF.
CREATE TABLE product_ingredients (
  product_id         BIGINT  NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  ingredient_id      BIGINT  NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  is_key_ingredient  BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (product_id, ingredient_id)
);

-- products <-> skin_types (M:N): which skin types a product suits.
CREATE TABLE product_skin_types (
  product_id    BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  skin_type_id  BIGINT NOT NULL REFERENCES skin_types(id) ON DELETE RESTRICT,
  PRIMARY KEY (product_id, skin_type_id)
);
