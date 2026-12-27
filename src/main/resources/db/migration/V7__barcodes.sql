-- Códigos de barras: qué objeto es cada producto, para reconocerlo la próxima vez, y qué tiques ya se apuntaron.
CREATE TABLE item_barcode (
    id       UUID        PRIMARY KEY,
    space_id UUID        NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    code     VARCHAR(13) NOT NULL,
    item_id  UUID        NOT NULL REFERENCES item (id) ON DELETE CASCADE,
    CONSTRAINT uk_item_barcode UNIQUE (space_id, code)
);
CREATE INDEX ix_item_barcode_item ON item_barcode (item_id);

-- Solo la huella SHA-256 del código del tique, nunca el código: puede llevar el NIF de quien vende.
ALTER TABLE purchase ADD COLUMN receipt_code VARCHAR(64);
CREATE INDEX ix_purchase_receipt_code ON purchase (space_id, receipt_code);
