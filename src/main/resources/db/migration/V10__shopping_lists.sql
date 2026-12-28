-- Varias listas de compras: la de siempre es la de comida y hogar (ADR-0011).
ALTER TABLE shopping_entry ADD COLUMN list VARCHAR(20) DEFAULT 'GROCERIES' NOT NULL;
ALTER TABLE shopping_entry ADD CONSTRAINT ck_shopping_list
    CHECK (list IN ('GROCERIES', 'CLOTHES', 'KITCHENWARE', 'FURNITURE', 'OTHER'));

-- Lo que hay que saber para acertar: la talla, las medidas o el modelo.
ALTER TABLE shopping_entry ADD COLUMN detail VARCHAR(120);
