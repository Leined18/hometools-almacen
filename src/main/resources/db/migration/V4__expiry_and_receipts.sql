-- Caducidad: cuánto de cada objeto caduca cada día. Lo que no está aquí no tiene fecha.
CREATE TABLE item_expiry (
    item_id    UUID    NOT NULL REFERENCES item (id) ON DELETE CASCADE,
    expires_on DATE    NOT NULL,
    quantity   INTEGER NOT NULL,
    PRIMARY KEY (item_id, expires_on),
    CONSTRAINT ck_item_expiry_quantity CHECK (quantity > 0)
);

-- La primera de esas fechas, para filtrar y ordenar.
ALTER TABLE item ADD COLUMN next_expiry DATE;
CREATE INDEX ix_item_next_expiry ON item (space_id, next_expiry);

-- Fotos y PDF de tiques y facturas. Uno puede valer para varias compras y gastos.
CREATE TABLE receipt (
    id           UUID        PRIMARY KEY,
    space_id     UUID        NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    content_type VARCHAR(40) NOT NULL,
    size_bytes   INTEGER     NOT NULL,
    content      BYTEA       NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX ix_receipt_space ON receipt (space_id);

ALTER TABLE purchase ADD COLUMN receipt_id UUID REFERENCES receipt (id) ON DELETE SET NULL;
CREATE INDEX ix_purchase_receipt ON purchase (receipt_id);
ALTER TABLE expense ADD COLUMN receipt_id UUID REFERENCES receipt (id) ON DELETE SET NULL;
CREATE INDEX ix_expense_receipt ON expense (receipt_id);
