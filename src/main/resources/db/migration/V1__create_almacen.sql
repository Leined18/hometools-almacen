-- Almacén: espacios compartidos, sus miembros, campos propios y objetos.
-- Borrar un espacio borra todo lo que contiene.

CREATE TABLE space (
    id               UUID         PRIMARY KEY,
    name             VARCHAR(80)  NOT NULL,
    kind             VARCHAR(20)  NOT NULL,
    last_item_number INTEGER      NOT NULL DEFAULT 0,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_space_kind CHECK (kind IN ('HOME', 'BUSINESS'))
);

CREATE TABLE space_member (
    id          UUID         PRIMARY KEY,
    space_id    UUID         NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    user_id     VARCHAR(128) NOT NULL,
    name        VARCHAR(80)  NOT NULL,
    member_role VARCHAR(20)  NOT NULL,
    joined_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_space_member UNIQUE (space_id, user_id),
    CONSTRAINT ck_space_member_role CHECK (member_role IN ('OWNER', 'MEMBER'))
);
CREATE INDEX ix_space_member_user ON space_member (user_id);

-- Solo la huella SHA-256 del código, nunca el código.
CREATE TABLE space_invitation (
    code_hash  VARCHAR(64) PRIMARY KEY,
    space_id   UUID        NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE custom_field (
    id            UUID        PRIMARY KEY,
    space_id      UUID        NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    name          VARCHAR(60) NOT NULL,
    field_type    VARCHAR(20) NOT NULL,
    sort_position BIGINT      NOT NULL,
    CONSTRAINT ck_custom_field_type CHECK (field_type IN ('TEXT', 'NUMBER', 'DATE'))
);
CREATE INDEX ix_custom_field_space ON custom_field (space_id);

CREATE TABLE item (
    id           UUID           PRIMARY KEY,
    space_id     UUID           NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    item_number  INTEGER        NOT NULL,
    name         VARCHAR(120)   NOT NULL,
    category     VARCHAR(80),
    location     VARCHAR(120),
    notes        VARCHAR(1000),
    quantity     INTEGER        NOT NULL,
    min_quantity INTEGER,
    price        NUMERIC(9, 2),
    search_text  VARCHAR(12000) NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    version      BIGINT         NOT NULL DEFAULT 0,
    CONSTRAINT uk_item_number UNIQUE (space_id, item_number),
    CONSTRAINT ck_item_quantity CHECK (quantity >= 0),
    CONSTRAINT ck_item_min_quantity CHECK (min_quantity >= 0),
    CONSTRAINT ck_item_price CHECK (price >= 0)
);

CREATE TABLE item_field_value (
    item_id     UUID         NOT NULL REFERENCES item (id) ON DELETE CASCADE,
    field_id    UUID         NOT NULL REFERENCES custom_field (id) ON DELETE CASCADE,
    field_value VARCHAR(500) NOT NULL,
    PRIMARY KEY (item_id, field_id)
);
CREATE INDEX ix_item_field_value_field ON item_field_value (field_id);
