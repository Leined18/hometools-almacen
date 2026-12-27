-- Foto de cada objeto, pequeña y dentro de la propia base de datos, como los tiques. Se borra con su objeto.
CREATE TABLE item_photo (
    id           UUID        PRIMARY KEY,
    space_id     UUID        NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    item_id      UUID        NOT NULL REFERENCES item (id) ON DELETE CASCADE,
    content_type VARCHAR(40) NOT NULL,
    size_bytes   INTEGER     NOT NULL,
    content      BYTEA       NOT NULL,
    CONSTRAINT uk_item_photo_item UNIQUE (item_id)
);
CREATE INDEX ix_item_photo_space ON item_photo (space_id);

-- Cuál es, para pedirla solo si la tiene, y si es del catálogo público: hay que decir de dónde sale (CC BY-SA).
ALTER TABLE item ADD COLUMN photo_id UUID;
ALTER TABLE item ADD COLUMN photo_from_catalog BOOLEAN NOT NULL DEFAULT FALSE;
