-- Presupuesto mensual de cada espacio, su reparto por lugares y los gastos que no vienen de la lista de compras.

CREATE TABLE budget (
    space_id UUID          PRIMARY KEY REFERENCES space (id) ON DELETE CASCADE,
    amount   NUMERIC(9, 2) NOT NULL,
    CONSTRAINT ck_budget_amount CHECK (amount > 0)
);

-- Qué parte del presupuesto es de cada lugar. Lo que no se reparte es común.
CREATE TABLE budget_share (
    space_id   UUID    NOT NULL REFERENCES budget (space_id) ON DELETE CASCADE,
    place_id   UUID    NOT NULL REFERENCES place (id) ON DELETE CASCADE,
    percentage INTEGER NOT NULL,
    PRIMARY KEY (space_id, place_id),
    CONSTRAINT ck_budget_share_percentage CHECK (percentage BETWEEN 1 AND 100)
);
CREATE INDEX ix_budget_share_place ON budget_share (place_id);

CREATE TABLE expense (
    id         UUID          PRIMARY KEY,
    space_id   UUID          NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    concept    VARCHAR(120)  NOT NULL,
    amount     NUMERIC(9, 2) NOT NULL,
    location   VARCHAR(120),
    spent_on   DATE          NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_expense_amount CHECK (amount > 0)
);
CREATE INDEX ix_expense_space ON expense (space_id, spent_on);
