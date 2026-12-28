# ADR-0012: Una casa y una empresa no son lo mismo

- Estado: aceptado
- Fecha: 2026-12-28

## Contexto

Un espacio es de una casa o de una empresa, pero hasta ahora las dos veían lo mismo: una despensa en la portada, «Comida y
hogar» o «Muebles» entre las listas de compras y «Caprichos» en el presupuesto. Daniel pidió adecuar cada contexto.

## Decisión

- **La interfaz tiene un solo sitio para lo que cambia**, `ui/src/app/context.ts`: palabras, ejemplos, categorías y lugares
  con los que se empieza. Los componentes no preguntan si es una casa o una empresa.
- **Cada clase de espacio tiene sus listas.** Las de empresa: mercancía, oficina, limpieza y seguridad, equipos y
  herramientas, y otros. Siguen siendo fijas y un dato de cada cosa por comprar ([ADR-0011](0011-varias-listas-de-compras.md)).
- **`ShoppingList.in` dice qué lista hace el papel de otra.** Vale para lo ya apuntado (migración V12), para un espacio que
  cambia de clase y para quien pide una que no toca (Cocina, una versión anterior de la interfaz). Nada queda en una lista
  que no se ve.
- **En una empresa, lo que escasea va a la lista de su categoría**: los folios a oficina, los guantes a limpieza y seguridad.
  En una casa sigue yendo a comida y hogar.
- **Una empresa ve lo que valen sus existencias**: cantidad por precio de cada objeto, y cuántos no tienen precio. No es una
  valoración contable: usa el último precio pagado, no el coste de cada entrada.

## Consecuencias

- Los nombres de las clases de empresa están en `lists.ts` y en `ShoppingList.java`; una prueba comprueba que coinciden.
- De empresa a casa se pierde detalle: oficina y equipos acaban en «Otros».
- Los gastos `EXTRA` son caprichos en una casa e imprevistos en una empresa: cambia el nombre, no el dato.
- No se separa el IVA: los importes son lo que se paga.
