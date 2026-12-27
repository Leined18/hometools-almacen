-- Gastos que se repiten, como el wifi. Al llegar su fecha se apunta un gasto normal en expense.
CREATE TABLE recurring_expense (
    id           UUID          PRIMARY KEY,
    space_id     UUID          NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    concept      VARCHAR(120)  NOT NULL,
    amount       NUMERIC(9, 2) NOT NULL,
    location     VARCHAR(120),
    every_months INTEGER       NOT NULL,
    -- El día elegido: un cobro del 31 pasa por el 28 de febrero y vuelve al 31.
    charge_day   INTEGER       NOT NULL,
    next_on      DATE          NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_recurring_expense_amount CHECK (amount > 0),
    CONSTRAINT ck_recurring_expense_every CHECK (every_months IN (1, 2, 3, 6, 12)),
    CONSTRAINT ck_recurring_expense_day CHECK (charge_day BETWEEN 1 AND 31)
);
CREATE INDEX ix_recurring_expense_space ON recurring_expense (space_id, next_on);
