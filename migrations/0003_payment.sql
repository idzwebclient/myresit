/*! © Trulab Production. Developed by Trulab Studio Division. */
ALTER TABLE receipts ADD COLUMN cash_sen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE receipts ADD COLUMN transfer_sen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE receipts ADD COLUMN bank_name TEXT NOT NULL DEFAULT '';
ALTER TABLE receipts ADD COLUMN bank_account TEXT NOT NULL DEFAULT '';
ALTER TABLE receipts ADD COLUMN bank_holder TEXT NOT NULL DEFAULT '';
UPDATE receipts SET cash_sen = paid_sen;
