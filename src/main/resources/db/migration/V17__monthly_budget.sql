-- Cada mes tiene su presupuesto (ADR-0017): con los anteriores se sabe cuánto ha ahorrado cada lugar.
ALTER TABLE budget ADD COLUMN month_start DATE;
UPDATE budget SET month_start = CAST(DATE_TRUNC('month', CURRENT_DATE) AS DATE);
ALTER TABLE budget ALTER COLUMN month_start SET NOT NULL;
-- Falso si se ha copiado del mes anterior y aún nadie ha dicho con cuánto se cuenta.
ALTER TABLE budget ADD COLUMN confirmed BOOLEAN DEFAULT TRUE NOT NULL;

-- Los meses que ya acabaron, tal como quedaron.
CREATE TABLE budget_month (
    space_id    UUID          NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    month_start DATE          NOT NULL,
    amount      NUMERIC(9, 2) NOT NULL,
    PRIMARY KEY (space_id, month_start)
);
CREATE TABLE budget_month_share (
    space_id    UUID    NOT NULL,
    month_start DATE    NOT NULL,
    place_id    UUID    NOT NULL REFERENCES place (id) ON DELETE CASCADE,
    percentage  INTEGER NOT NULL,
    PRIMARY KEY (space_id, month_start, place_id),
    FOREIGN KEY (space_id, month_start) REFERENCES budget_month (space_id, month_start) ON DELETE CASCADE
);
CREATE INDEX ix_budget_month_share_place ON budget_month_share (place_id);
