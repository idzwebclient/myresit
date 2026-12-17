ALTER TABLE companies ADD COLUMN features TEXT NOT NULL DEFAULT '[]';

UPDATE companies SET features = '["agent"]';
