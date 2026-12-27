# ADR-0008: Leer códigos de barras

- Estado: propuesto
- Fecha: 2026-12-27

## Contexto

Daniel quiere leer el código de barras de los productos y también el del tique, y que se añadan a las compras. Un código de
producto (EAN) solo es un número, sin nombre ni precio. El de un tique lo identifica, pero no lleva la lista de lo comprado;
el QR de Hacienda (VERI\*FACTU o TicketBAI) trae además la fecha y el total.

## Decisión

- **El código del tique completa la lectura del texto**, en la misma foto. Si es el QR de Hacienda, su fecha y su total mandan
  sobre los leídos. Si solo se lee el código, se propone una línea con el total.
- **Avisa si el tique ya estaba apuntado, sin impedirlo**: algunas tiendas imprimen el mismo código en todos. Se guarda la
  huella SHA-256, no el código, porque puede llevar el NIF de quien vende.
- **Cada producto se recuerda por espacio** (`item_barcode`): al guardar la compra, su código queda unido al objeto. La
  próxima vez sale con el nombre que le puso la casa.
- **El nombre de un producto nuevo sale de Open Food Facts**: público, gratuito y sin clave. Lo pregunta el servidor, solo con
  el código, con 3 segundos de límite; si falla, se escribe a mano. Los códigos internos de una tienda no se consultan.
- **ZXing (WebAssembly) dentro del navegador**, servido en `/ocr/`. El lector propio de los navegadores no está en todos.
- **Los productos, con la cámara en directo** (ampliado el mismo día, a petición de Daniel): se pasan uno tras otro. Un código
  cuenta cuando se lee dos veces seguidas, y no se repite hasta que lleva 1,5 segundos fuera de la imagen. El vídeo no sale
  del dispositivo ni se guarda. El gateway tiene que permitir la cámara al propio origen (`camera=(self)`).
- **La foto sigue como alternativa**, si no hay cámara o no se da permiso. En las apps instaladas (otro origen y sin el permiso
  del sistema) la cámara en directo no se abre todavía. El tique siempre se lee con una foto.
- **El precio sale de la etiqueta del estante o de la última compra** (ampliado el mismo día): no está en el código. Con la
  cámara abierta se buscan en la etiqueta las cifras más grandes con forma de precio (el de por kilo va más pequeño), se
  ponen del mismo alto y las lee Tesseract en el dispositivo. Leer la etiqueta entera fallaba con las de color y con los
  céntimos pequeños.
  Sin leerla, se propone lo que costó la última vez. Siempre se dice de dónde sale y se puede cambiar.
- **Cada línea puede llevar categoría y lugar.** Los de un producto conocido vienen puestos; vacíos, no cambian nada.

## Consecuencias

- El lector de precios acierta unas 5 de cada 6 etiquetas simuladas nuevas; falta medirlo con etiquetas reales.
- Un precio mal leído o antiguo entra en el presupuesto si no se revisa.
- Escanear un producto que ya está en el tique leído añade otra línea: el total deja de cuadrar y se nota.
- Open Food Facts lo escriben voluntarios: faltan productos y algún nombre estará mal. Admite 15 consultas por minuto.
- La migración V7 solo añade una tabla y una columna vacía.
- La imagen crece 1 MB.
