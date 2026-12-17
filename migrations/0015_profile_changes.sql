CREATE TABLE profile_changes (
  id INTEGER PRIMARY KEY,
  company_id INTEGER REFERENCES companies(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  decided_by INTEGER REFERENCES users(id),
  decided_at TEXT,
  remark TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX profile_changes_open ON profile_changes(company_id, status);
CREATE UNIQUE INDEX profile_changes_one_pending ON profile_changes(user_id) WHERE status = 'pending';
