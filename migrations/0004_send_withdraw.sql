/*! © Trulab Production. Developed by Trulab Studio Division. */
ALTER TABLE receipts ADD COLUMN sent_customer_at TEXT;
ALTER TABLE receipts ADD COLUMN sent_agent_at TEXT;

CREATE TABLE withdrawals (
  id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  agent_id INTEGER NOT NULL REFERENCES users(id),
  amount_sen INTEGER NOT NULL CHECK (amount_sen > 0),
  bank_name TEXT NOT NULL,
  bank_account TEXT NOT NULL,
  bank_holder TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'rejected')),
  reference TEXT NOT NULL DEFAULT '',
  handled_by INTEGER REFERENCES users(id),
  handled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX withdrawals_agent ON withdrawals(agent_id, created_at);
CREATE INDEX withdrawals_company ON withdrawals(company_id, status);
