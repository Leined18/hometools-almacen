# ADR-0013: La comida con los utensilios de cocina, y la limpieza aparte

- Estado: aceptado
- Fecha: 2026-12-28

## Contexto

Idea del buzón aceptada por Daniel: la comida no combina con los productos de limpieza. Cambia las listas de casa del
[ADR-0011](0011-varias-listas-de-compras.md); las de empresa siguen como en el [ADR-0012](0012-casa-y-empresa.md).

## Decisión

- **Las listas de casa son cinco**: comida y utensilios, limpieza y hogar, ropa, muebles y otros.
- **`CLEANING` pasa a ser de los dos**: «Limpieza y hogar» en una casa, «Limpieza y seguridad» en una empresa.
- **`KITCHENWARE` se conserva pero ya no se ofrece**: quien la pida (una pestaña abierta con la versión anterior) acaba en
  la de comida y utensilios.
- **En una casa, lo de limpieza que escasea va a su lista**, por la categoría del objeto. Lo demás, a la de comida.

## Consecuencias

- La migración V13 mueve lo ya apuntado, según su categoría. Lo que no tenía categoría se queda en comida: se edita y se
  elige otra lista.
- Cocina no cambia: sigue sin decir la lista, y usa la de comida.
