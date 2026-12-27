# ADR-0007: Escanear tiques enteros

- Estado: propuesto
- Fecha: 2026-12-27

## Contexto

Daniel quiere escanear un tique y que sus compras queden apuntadas, eligiendo entre dos casos: compras de otra época, solo
como referencia, o compras que se descuentan del presupuesto. Un tique también puede traer servicios, y quiere saber cuánto
gasta en cada comercio.

## Decisión

- **Se lee el texto de la foto, no el código de barras.** El código de un tique lo identifica, pero no lleva la lista de lo
  comprado. (Ampliado en [ADR-0008](0008-codigos-de-barras.md): el código se lee además del texto.)
- **Lector dentro del navegador** (Tesseract, el mismo que Biomagnetismo): gratis y sin enviar la foto a terceros. Lo sirve
  la propia app en `/ocr/` y solo se descarga al usarlo.
- **El total del tique comprueba la lectura.** Si las líneas no suman lo que pone, se lee otra vez a otro tamaño; si sigue
  sin cuadrar, se avisa. Nada se guarda sin que la persona lo revise.
- **Referencia** (`counted = false`): queda en «Comprado» y no cambia cantidades, lista ni presupuesto. Lo que no existía se
  crea con cantidad cero, y toma el precio solo si no tenía.
- **Descontar** (`counted = true`): igual que comprar desde la lista, pero cuenta en el mes de la fecha del tique.
- **Un tique se apunta en una sola petición**, todo o nada. La foto va después, en otra: si falla, las compras ya están.
- **Un servicio es una compra sin objeto**, no un gasto suelto: así el tique queda junto y vale también como referencia.
- **El comercio es un dato de cada compra**, distinto de los lugares de la casa. Se escribe igual que la primera vez.

## Consecuencias

- La lectura falla con fotos torcidas, arrugadas o borrosas, y con formatos de tique poco habituales.
- Que el total cuadre no garantiza las cantidades ni los nombres: hay que mirarlos.
- La migración V6 solo añade columnas con valor por defecto: las compras anteriores siguen contando igual.
- La imagen crece unos 14 MB.
