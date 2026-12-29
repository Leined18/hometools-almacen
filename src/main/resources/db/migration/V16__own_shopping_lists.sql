-- Las listas de compras son de cada espacio (ADR-0016): se empieza con la habitual y el resto las crea la persona.
CREATE TABLE shopping_list (
    space_id UUID        NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    -- El de su plantilla (GROCERIES...) o, en las inventadas, un UUID.
    code     VARCHAR(36) NOT NULL,
    name     VARCHAR(40) NOT NULL,
    icon     VARCHAR(20) NOT NULL,
    position INTEGER     NOT NULL,
    PRIMARY KEY (space_id, code)
);

INSERT INTO shopping_list (space_id, code, name, icon, position)
SELECT id,
       CASE kind WHEN 'BUSINESS' THEN 'STOCK' ELSE 'GROCERIES' END,
       CASE kind WHEN 'BUSINESS' THEN 'Mercancía' ELSE 'Comida y utensilios' END,
       CASE kind WHEN 'BUSINESS' THEN 'parcel' ELSE 'basket' END,
       0
FROM space;

-- De las demás, solo las que tienen algo apuntado.
INSERT INTO shopping_list (space_id, code, name, icon, position)
SELECT DISTINCT e.space_id,
       e.list,
       CASE e.list
           WHEN 'CLEANING' THEN CASE s.kind WHEN 'BUSINESS' THEN 'Limpieza y seguridad' ELSE 'Limpieza y hogar' END
           WHEN 'CLOTHES' THEN 'Ropa'
           WHEN 'KITCHENWARE' THEN 'Utensilios'
           WHEN 'FURNITURE' THEN 'Muebles'
           WHEN 'OFFICE' THEN 'Oficina'
           WHEN 'EQUIPMENT' THEN 'Equipos y herramientas'
           WHEN 'STOCK' THEN 'Mercancía'
           WHEN 'GROCERIES' THEN 'Comida y utensilios'
           ELSE 'Otros' END,
       CASE e.list
           WHEN 'CLEANING' THEN 'drop'
           WHEN 'CLOTHES' THEN 'shirt'
           WHEN 'KITCHENWARE' THEN 'pot'
           WHEN 'FURNITURE' THEN 'sofa'
           WHEN 'OFFICE' THEN 'folder'
           WHEN 'EQUIPMENT' THEN 'tool'
           WHEN 'STOCK' THEN 'parcel'
           WHEN 'GROCERIES' THEN 'basket'
           ELSE 'gift' END,
       CASE e.list
           WHEN 'CLEANING' THEN 1
           WHEN 'OFFICE' THEN 2
           WHEN 'CLOTHES' THEN 2
           WHEN 'EQUIPMENT' THEN 3
           WHEN 'FURNITURE' THEN 3
           ELSE 4 END
FROM shopping_entry e JOIN space s ON s.id = e.space_id
WHERE e.list <> CASE s.kind WHEN 'BUSINESS' THEN 'STOCK' ELSE 'GROCERIES' END;

ALTER TABLE shopping_entry DROP CONSTRAINT ck_shopping_list;
ALTER TABLE shopping_entry ALTER COLUMN list DROP DEFAULT;
ALTER TABLE shopping_entry ALTER COLUMN list SET DATA TYPE VARCHAR(36);
ALTER TABLE shopping_entry ADD CONSTRAINT fk_shopping_list
    FOREIGN KEY (space_id, list) REFERENCES shopping_list (space_id, code) ON UPDATE CASCADE;

-- «Limpiar» lo comprado solo lo aparta de la vista: sigue contando en el presupuesto.
ALTER TABLE purchase ADD COLUMN cleared BOOLEAN DEFAULT FALSE NOT NULL;
