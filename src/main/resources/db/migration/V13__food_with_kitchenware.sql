-- La comida va con los utensilios de cocina, y la limpieza tiene su lista en casa (ADR-0013).
UPDATE shopping_entry
SET list = 'CLEANING', version = version + 1
WHERE list = 'GROCERIES' AND lower(trim(category)) IN ('limpieza', 'higiene personal', 'higiene');

UPDATE shopping_entry
SET list = 'GROCERIES', category = coalesce(category, 'Utensilios de cocina'), version = version + 1
WHERE list = 'KITCHENWARE';
