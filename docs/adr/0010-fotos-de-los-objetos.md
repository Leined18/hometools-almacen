# ADR-0010: Fotos de los objetos

- Estado: propuesto
- Fecha: 2026-12-27

## Contexto

Daniel quiere ver cada producto como está en la tienda. Se ha entendido como la foto de su envase, no la del estante.

## Decisión

- **Al escanear un código, la foto sale de Open Food Facts**, con el nombre y en la misma consulta. La persona la ve antes de
  guardar y puede quitarla, hacer otra con la cámara o elegir una suya. La del catálogo nunca sustituye a una guardada.
- **La descarga el servidor**, solo de los dominios del catálogo, sin seguir redirecciones, hasta 300 KB y solo JPEG. Así el
  navegador no se conecta con nadie más y la CSP no cambia.
- **Una por objeto, en PostgreSQL** (`item_photo`), como los tiques y por lo mismo: entra en la copia de seguridad y se borra
  con su objeto. La app la reduce a 800 puntos (480 hasta el 2026-12-28), lo que quita también los datos ocultos, como el lugar.
- **Otra foto es otro id**: el navegador la guarda 30 días sin volver a preguntar. Solo la ven los miembros del espacio.
- **Las del catálogo llevan su atribución** en la ficha: son CC BY-SA.

## Consecuencias

- Las hacen voluntarios: faltarán productos y alguna no será del envase español.
- Cada espacio admite 50 MB, unas quinientas fotos de 100 KB, que aumentan la copia diaria.
- Lo que ya estaba guardado no tiene foto hasta que se vuelve a escanear o se le pone desde su ficha.
- La migración V9 solo añade una tabla y dos columnas.
