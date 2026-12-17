ALTER TABLE receipts ADD COLUMN customer_name TEXT NOT NULL DEFAULT '';
ALTER TABLE receipts ADD COLUMN customer_ic TEXT NOT NULL DEFAULT '';
ALTER TABLE receipts ADD COLUMN customer_address TEXT NOT NULL DEFAULT '';

UPDATE receipts SET
  customer_name = (SELECT name FROM customers WHERE id = receipts.customer_id),
  customer_ic = (SELECT ic_no FROM customers WHERE id = receipts.customer_id),
  customer_address = (SELECT address FROM customers WHERE id = receipts.customer_id);

CREATE UNIQUE INDEX users_one_manager ON users(branch_id) WHERE role = 'manager' AND active = 1;
