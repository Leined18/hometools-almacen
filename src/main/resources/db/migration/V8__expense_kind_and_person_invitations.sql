-- Los gastos fijos del mes se apartan del presupuesto antes que nada, y los caprichos se ven en su propio apartado.
ALTER TABLE expense ADD COLUMN kind VARCHAR(10) DEFAULT 'OTHER' NOT NULL;
ALTER TABLE expense ADD CONSTRAINT ck_expense_kind CHECK (kind IN ('OTHER', 'EXTRA', 'FIXED'));

-- Hasta ahora no se guardaba de dónde salía cada gasto: son fijos los que se llaman como uno que se repite.
UPDATE expense SET kind = 'FIXED'
WHERE EXISTS (SELECT 1 FROM recurring_expense r WHERE r.space_id = expense.space_id AND r.concept = expense.concept);

-- Invitaciones a una persona concreta de VitaTools. De ella solo se guarda una clave (nunca su identificador de Auth0)
-- y cómo se llama, para que quien invita sepa a quién espera. Se borra al aceptarla, rechazarla o caducar.
CREATE TABLE person_invitation (
    id         UUID         PRIMARY KEY,
    space_id   UUID         NOT NULL REFERENCES space (id) ON DELETE CASCADE,
    person_key VARCHAR(64)  NOT NULL,
    name       VARCHAR(80)  NOT NULL,
    invited_by VARCHAR(80)  NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_person_invitation UNIQUE (space_id, person_key)
);
CREATE INDEX ix_person_invitation_person ON person_invitation (person_key);
