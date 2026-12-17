/*! © Trulab Production. Developed by Trulab Studio Division. */
CREATE TABLE companies (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  ssm TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  logo_key TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  company_id INTEGER REFERENCES companies(id),
  role TEXT NOT NULL,
  name TEXT NOT NULL,
  ic_no TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  state TEXT,
  branch_id INTEGER REFERENCES branches(id),
  recruited_by INTEGER REFERENCES users(id),
  photo_key TEXT,
  ic_key TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE branches (
  id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  partner_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  state TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  receipt_seq INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (company_id, code)
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);

CREATE INDEX users_company ON users(company_id, role);
CREATE INDEX users_branch ON users(branch_id);
CREATE INDEX branches_company ON branches(company_id, state);
CREATE INDEX sessions_user ON sessions(user_id);
