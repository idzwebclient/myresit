/*! © Trulab Production. Developed by Trulab Studio Division. */
ALTER TABLE purities ADD COLUMN percent REAL NOT NULL DEFAULT 0;
UPDATE purities SET percent = round(CAST(name AS REAL) / 10, 2) WHERE name GLOB '[0-9]*';
