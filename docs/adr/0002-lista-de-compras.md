# ADR-0002: Lista de compras dentro de Almacén

- Estado: aceptado
- Fecha: 2026-12-26

## Contexto

La lista de compras tiene que guardar lo comprado en su sitio, apuntar sola lo que escasea y servir de base al
presupuesto y a la futura app Cocina. Hasta ahora el lugar era un texto libre y solo se contaban unidades.

## Decisión

- **La lista vive en Almacén**, no en otra app. Comprar cambia el objeto, el histórico y la lista en una sola
  transacción: no puede quedar a medias.
- **Lugares propios de cada espacio.** `item.location` sigue siendo el nombre, con una clave foránea a
  `place (space_id, name)` y `ON UPDATE CASCADE`. La API no cambia para quien ya la usaba y escribir un lugar nuevo lo
  crea. «Baño», «baño» y «bano» son el mismo.
- **Cantidades enteras** en unidades, gramos o mililitros, con el precio por unidad, kilo o litro. Evita decimales y
  permite descontar 200 g de una receta. No se mezclan medidas en un mismo objeto.
- **Un nombre, un objeto.** Al comprar se suma al objeto enlazado o al que se llame igual; si no existe, se crea.
- **Reposición solo al cruzar el aviso.** Si alguien quita algo de la lista, no vuelve hasta que se reponga y escasee
  otra vez. Reponerlo a mano quita lo que apuntó la app.
- **El histórico es una copia** del momento: editar o borrar el objeto no lo cambia.

## Consecuencias

- Un objeto está en un solo lugar: si una compra se guarda en otro, el objeto entero pasa a ese lugar.
- Una compra marcada por error no se puede deshacer con un botón: se corrige la cantidad en el objeto.
- La migración V2 convierte los lugares ya escritos y apunta en la lista lo que ya escasea. La versión anterior de la
  app no conoce los lugares: para volver atrás hay que restaurar la copia de la base de datos.
