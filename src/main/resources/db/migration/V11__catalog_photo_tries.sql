-- La foto del catálogo que no llegó al escanear se busca después. Aquí, cuántas veces se ha intentado con cada código:
-- los que ya estaban empiezan en 0, así que también se busca la de lo escaneado antes de que hubiera fotos.
ALTER TABLE item_barcode ADD COLUMN photo_tries SMALLINT NOT NULL DEFAULT 0;
