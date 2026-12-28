-- Cuándo se preguntó por última vez si un objeto sigue en su sitio (ADR-0014).
ALTER TABLE item ADD COLUMN checked_at TIMESTAMP WITH TIME ZONE;
