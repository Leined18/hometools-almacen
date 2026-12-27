-- Tiques enteros: compras de otra época que no cuentan en el presupuesto, servicios, y dónde se compró.
ALTER TABLE purchase ADD COLUMN counted BOOLEAN DEFAULT TRUE NOT NULL;
ALTER TABLE purchase ADD COLUMN service BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE purchase ADD COLUMN merchant VARCHAR(120);
