ALTER TABLE users ADD COLUMN code TEXT;

CREATE UNIQUE INDEX users_code ON users(COALESCE(company_id, 0), code);
