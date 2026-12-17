/*! © Trulab Production. Developed by Trulab Studio Division. */
ALTER TABLE withdrawals ADD COLUMN payee_note TEXT NOT NULL DEFAULT '';
ALTER TABLE withdrawals ADD COLUMN proof_key TEXT;
