-- 002: Users of the system (customers and administrators).

CREATE TABLE users (
  id             BIGSERIAL PRIMARY KEY,
  full_name      VARCHAR(100) NOT NULL CHECK (length(trim(full_name)) > 0),
  email          VARCHAR(150) NOT NULL UNIQUE,
  password_hash  TEXT         NOT NULL,
  role           VARCHAR(20)  NOT NULL DEFAULT 'USER',
  phone          VARCHAR(30),
  date_of_birth  DATE,
  gender         VARCHAR(20),
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT users_role_check   CHECK (role IN ('USER', 'ADMIN')),
  -- Emails are stored lower-case so 'A@x.com' and 'a@x.com' cannot both register.
  CONSTRAINT users_email_lower  CHECK (email = lower(email)),
  CONSTRAINT users_email_format CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT users_gender_check CHECK (gender IS NULL OR gender IN ('FEMALE', 'MALE', 'OTHER')),
  CONSTRAINT users_dob_past     CHECK (date_of_birth IS NULL OR date_of_birth < CURRENT_DATE)
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
