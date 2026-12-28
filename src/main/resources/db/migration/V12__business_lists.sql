-- Una empresa tiene sus propias listas de compras (ADR-0012).
ALTER TABLE shopping_entry DROP CONSTRAINT ck_shopping_list;
ALTER TABLE shopping_entry ADD CONSTRAINT ck_shopping_list
    CHECK (list IN ('GROCERIES', 'CLOTHES', 'KITCHENWARE', 'FURNITURE',
                    'STOCK', 'OFFICE', 'CLEANING', 'EQUIPMENT', 'OTHER'));

-- Lo que una empresa ya tenía apuntado pasa a la lista que hace su papel, como ShoppingList.in.
UPDATE shopping_entry
SET list = CASE list WHEN 'GROCERIES' THEN 'STOCK' WHEN 'CLOTHES' THEN 'CLEANING' ELSE 'EQUIPMENT' END,
    version = version + 1
WHERE list <> 'OTHER'
  AND space_id IN (SELECT id FROM space WHERE kind = 'BUSINESS');
