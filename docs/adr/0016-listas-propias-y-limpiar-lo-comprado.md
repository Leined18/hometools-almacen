# ADR-0016: Listas de compras propias y limpiar lo comprado

- Estado: aceptado
- Fecha: 2026-12-29

## Contexto

Las listas eran fijas ([ADR-0011](0011-varias-listas-de-compras.md)). Daniel quiso empezar con una, añadir las suyas
hasta doce, pasar de una a otra como páginas, subir o bajar el precio de euro en euro y limpiar lo ya comprado.

## Decisión

- **Una lista es un dato del espacio** (V16): nombre, icono y, si viene de un modelo (ropa, muebles…), sus clases y el
  detalle que pide. Los modelos siguen en `lists.ts`. Un espacio nuevo empieza con una. La migración conserva las que ya
  tenían algo.
- **Doce como mucho**, comprobado en el servidor.
- **Limpiar no borra.** Lo comprado se marca como eliminado, sale de la vista y se puede recuperar. Las cuentas del mes y
  el gasto por comercio lo siguen contando: se pagó igual.
- **Elegir varias** compra con el precio de la lista; elegir una abre su ficha, para ajustar cantidad, precio y lugar.
- **Las flechas cambian el precio por unidad** y guardan al parar de pulsar, con el mismo `If-Match` que la ficha.

## Consecuencias

- V16 cambia de dónde sale el código de cada lista: volver a la versión anterior exige la copia de antes.
- La lista habitual se renombra, pero no se elimina. Al eliminar otra, lo que tuviera pendiente pasa a la habitual.
