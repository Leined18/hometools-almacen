-- Lugares propios de cada espacio, unidades de medida, lista de compras e histórico de lo comprado.

CREATE TABLE place (
    id       UUID         PRIMARY KEY,
    space_id UUID         NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    name     VARCHAR(120) NOT NULL,
    CONSTRAINT uk_place_name UNIQUE (space_id, name)
);

-- Los lugares ya escritos en los objetos pasan a ser lugares del espacio. «Garaje» y «garaje» son el mismo.
INSERT INTO place (id, space_id, name)
SELECT gen_random_uuid(), space_id, min(location)
FROM item
WHERE location IS NOT NULL
GROUP BY space_id, lower(location);

UPDATE item
SET location = (SELECT p.name FROM place p
                WHERE p.space_id = item.space_id AND lower(p.name) = lower(item.location))
WHERE location IS NOT NULL;

-- Al renombrar un lugar, sus objetos lo siguen.
ALTER TABLE item ADD CONSTRAINT fk_item_place
    FOREIGN KEY (space_id, location) REFERENCES place (space_id, name) ON UPDATE CASCADE;
CREATE INDEX ix_item_place ON item (space_id, location);

-- La cantidad se guarda en unidades, gramos o mililitros; el precio es por unidad, kilo o litro.
ALTER TABLE item ADD COLUMN unit VARCHAR(20) DEFAULT 'UNIT' NOT NULL;
ALTER TABLE item ADD CONSTRAINT ck_item_unit CHECK (unit IN ('UNIT', 'GRAM', 'MILLILITER'));

CREATE TABLE shopping_entry (
    id         UUID         PRIMARY KEY,
    space_id   UUID         NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    item_id    UUID         REFERENCES item (id) ON DELETE SET NULL,
    name       VARCHAR(120) NOT NULL,
    category   VARCHAR(80),
    location   VARCHAR(120),
    quantity   INTEGER      NOT NULL,
    unit       VARCHAR(20)  NOT NULL,
    price      NUMERIC(9, 2),
    priority   VARCHAR(20)  NOT NULL,
    needed_by  DATE,
    later      BOOLEAN      NOT NULL,
    automatic  BOOLEAN      NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version    BIGINT       DEFAULT 0 NOT NULL,
    CONSTRAINT fk_shopping_place FOREIGN KEY (space_id, location) REFERENCES place (space_id, name) ON UPDATE CASCADE,
    CONSTRAINT ck_shopping_quantity CHECK (quantity > 0),
    CONSTRAINT ck_shopping_unit CHECK (unit IN ('UNIT', 'GRAM', 'MILLILITER')),
    CONSTRAINT ck_shopping_price CHECK (price >= 0),
    CONSTRAINT ck_shopping_priority CHECK (priority IN ('HIGH', 'NORMAL', 'LOW'))
);
CREATE INDEX ix_shopping_space ON shopping_entry (space_id);
CREATE INDEX ix_shopping_item ON shopping_entry (item_id);

-- Lo que ya queda poco entra en la lista desde el primer día.
INSERT INTO shopping_entry (id, space_id, item_id, name, category, location, quantity, unit, price, priority,
                            later, automatic, created_at)
SELECT gen_random_uuid(), space_id, id, name, category, location, min_quantity + 1 - quantity, 'UNIT', price, 'NORMAL',
       FALSE, TRUE, CURRENT_TIMESTAMP
FROM item
WHERE quantity <= min_quantity;

-- Copia de cómo era cada compra: no cambia aunque después se edite o se borre el objeto.
CREATE TABLE purchase (
    id           UUID         PRIMARY KEY,
    space_id     UUID         NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    item_id      UUID         REFERENCES item (id) ON DELETE SET NULL,
    name         VARCHAR(120) NOT NULL,
    category     VARCHAR(80),
    location     VARCHAR(120),
    quantity     INTEGER      NOT NULL,
    unit         VARCHAR(20)  NOT NULL,
    total        NUMERIC(9, 2),
    purchased_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_purchase_quantity CHECK (quantity > 0),
    CONSTRAINT ck_purchase_total CHECK (total >= 0)
);
CREATE INDEX ix_purchase_space ON purchase (space_id, purchased_at);
CREATE INDEX ix_purchase_item ON purchase (item_id, purchased_at);
