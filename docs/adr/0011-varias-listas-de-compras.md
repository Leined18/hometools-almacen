# ADR-0011: Varias listas de compras

- Estado: aceptado; las listas ya no son fijas desde el [ADR-0016](0016-listas-propias-y-limpiar-lo-comprado.md)
- Fecha: 2026-12-28

## Contexto

Idea del buzón aceptada por Daniel: listas para ropa, utensilios de cocina, muebles y otros, con clasificaciones que se
adapten a cada una, y compras futuras.

## Decisión

- **Cinco listas fijas**: comida y hogar, ropa, utensilios de cocina, muebles y otros. Son un dato de cada cosa por
  comprar (`shopping_entry.list`), no una tabla: nadie tiene que crearlas ni ponerles nombre.
- **Las clases de cada lista son sugerencias de la interfaz** (`ui/src/app/lists.ts`). La categoría sigue siendo un texto:
  se puede escribir otra y desde entonces se ofrece.
- **Un dato más, `detail`**: talla, medidas o modelo. La pregunta cambia con la lista. Al comprar algo nuevo pasa a las
  notas del objeto.
- **«Compras futuras» es el «Más adelante» de siempre**, ahora en cada lista: no cuenta en el gasto del mes.
- **Un nombre sigue estando una sola vez en el espacio** (ADR-0002): lo mismo no puede estar en dos listas. La interfaz
  dice en cuál está.

## Consecuencias

- Quien no envía `list` (Cocina, una versión anterior de la interfaz) usa la de comida y hogar.
- El presupuesto cuenta lo pendiente de este mes de todas las listas juntas.
- La migración V10 deja lo que ya había en comida y hogar. Para moverlo, se edita y se elige otra lista.
