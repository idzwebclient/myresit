/*! © Trulab Production. Developed by Trulab Studio Division. */
CREATE TABLE heirs (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  ic_no TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX heirs_user ON heirs(user_id);
