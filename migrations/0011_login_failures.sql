CREATE TABLE login_failures (
  phone TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX login_failures_phone ON login_failures(phone, at);
