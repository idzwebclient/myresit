/*! © Trulab Production. Developed by Trulab Studio Division. */
ALTER TABLE receipts ADD COLUMN void_at TEXT;
ALTER TABLE receipts ADD COLUMN void_by INTEGER REFERENCES users(id);
ALTER TABLE receipts ADD COLUMN void_reason TEXT;
