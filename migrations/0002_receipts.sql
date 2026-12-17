/*! © Trulab Production. Developed by Trulab Studio Division. */
ALTER TABLE companies ADD COLUMN rate_gold INTEGER NOT NULL DEFAULT 100;
ALTER TABLE companies ADD COLUMN rate_suasa INTEGER NOT NULL DEFAULT 100;
ALTER TABLE companies ADD COLUMN rate_silver INTEGER NOT NULL DEFAULT 100;

CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  phone TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  ic_no TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  agent_id INTEGER REFERENCES users(id),
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (company_id, phone)
);

CREATE TABLE receipts (
  id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  branch_id INTEGER NOT NULL REFERENCES branches(id),
  staff_id INTEGER NOT NULL REFERENCES users(id),
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  agent_id INTEGER REFERENCES users(id),
  recruiter_id INTEGER REFERENCES users(id),
  number TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('beli', 'pajak')),
  gold_g REAL NOT NULL DEFAULT 0,
  suasa_g REAL NOT NULL DEFAULT 0,
  silver_g REAL NOT NULL DEFAULT 0,
  value_sen INTEGER NOT NULL DEFAULT 0,
  redeem_sen INTEGER NOT NULL DEFAULT 0,
  loan_sen INTEGER NOT NULL DEFAULT 0,
  paid_sen INTEGER NOT NULL DEFAULT 0,
  institution TEXT NOT NULL DEFAULT '',
  commission_sen INTEGER NOT NULL DEFAULT 0,
  override_sen INTEGER NOT NULL DEFAULT 0,
  item_key TEXT,
  ic_key TEXT,
  video_key TEXT,
  note TEXT NOT NULL DEFAULT '',
  token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE receipt_items (
  id INTEGER PRIMARY KEY,
  receipt_id INTEGER NOT NULL REFERENCES receipts(id),
  metal TEXT NOT NULL CHECK (metal IN ('emas', 'suasa', 'perak')),
  purity TEXT NOT NULL DEFAULT '',
  weight_g REAL NOT NULL,
  price_sen INTEGER NOT NULL DEFAULT 0,
  amount_sen INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX customers_agent ON customers(agent_id);
CREATE INDEX receipts_company_time ON receipts(company_id, created_at);
CREATE INDEX receipts_branch_time ON receipts(branch_id, created_at);
CREATE INDEX receipts_staff ON receipts(staff_id, created_at);
CREATE INDEX receipts_agent ON receipts(agent_id);
CREATE INDEX receipts_recruiter ON receipts(recruiter_id);
CREATE INDEX receipt_items_receipt ON receipt_items(receipt_id);
