-- Cómo se ve cada lugar: un dibujo o una de sus fotos (ADR-0015).
ALTER TABLE place ADD COLUMN picture VARCHAR(20) DEFAULT 'BOX' NOT NULL;
ALTER TABLE place ADD CONSTRAINT ck_place_picture
    CHECK (picture IN ('BOX', 'SHELF', 'FRIDGE', 'SAFE', 'WARDROBE', 'DRAWER'));

CREATE TABLE place_photo (
    id           UUID        PRIMARY KEY,
    space_id     UUID        NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    place_id     UUID        NOT NULL REFERENCES place (id) ON DELETE CASCADE,
    content_type VARCHAR(40) NOT NULL,
    size_bytes   INTEGER     NOT NULL,
    content      BYTEA       NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX ix_place_photo_space ON place_photo (space_id);
CREATE INDEX ix_place_photo_place ON place_photo (place_id);

-- La que se enseña; vacía si se ve el dibujo. Al borrarla vuelve el dibujo.
ALTER TABLE place ADD COLUMN photo_id UUID REFERENCES place_photo (id) ON DELETE SET NULL;

-- Más etiquetas además de la categoría, que es la principal y la que agrupa.
CREATE TABLE item_tag (
    item_id UUID        NOT NULL REFERENCES item (id) ON DELETE CASCADE,
    name    VARCHAR(80) NOT NULL,
    PRIMARY KEY (item_id, name)
);
CREATE TABLE shopping_entry_tag (
    entry_id UUID        NOT NULL REFERENCES shopping_entry (id) ON DELETE CASCADE,
    name     VARCHAR(80) NOT NULL,
    PRIMARY KEY (entry_id, name)
);
