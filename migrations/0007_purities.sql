/*! © Trulab Production. Developed by Trulab Studio Division. */
UPDATE receipt_items SET metal = 'emas', purity = 'Suasa' WHERE metal = 'suasa';
UPDATE receipts SET gold_g = round(gold_g + suasa_g, 2);
ALTER TABLE receipts DROP COLUMN suasa_g;
ALTER TABLE companies DROP COLUMN rate_suasa;

CREATE TABLE purities (
  id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  metal TEXT NOT NULL CHECK (metal IN ('emas', 'perak')),
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (company_id, metal, name)
);

INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', '999.9' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', '999' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', '916' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', '875' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', '835' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', '750' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', '585' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', '375' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'emas', 'Suasa' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'perak', '999' FROM companies;
INSERT INTO purities (company_id, metal, name) SELECT id, 'perak', '925' FROM companies;
