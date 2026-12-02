-- 003: Lookup (reference) tables. Each name is stored once (3NF);
-- other tables point to these rows by id instead of repeating the text.

CREATE TABLE skin_types (
  id           BIGSERIAL PRIMARY KEY,
  name         VARCHAR(30) NOT NULL UNIQUE,
  description  TEXT
);

CREATE TABLE skin_concerns (
  id           BIGSERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  description  TEXT
);

CREATE TABLE ingredients (
  id           BIGSERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  description  TEXT
);

CREATE TABLE product_categories (
  id           BIGSERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  description  TEXT,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE
);
