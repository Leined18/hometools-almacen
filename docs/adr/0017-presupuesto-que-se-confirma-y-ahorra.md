# ADR-0017: Presupuesto que se confirma cada mes y ahorra por lugar

- Estado: aceptado
- Fecha: 2026-12-29

## Contexto

El presupuesto ([ADR-0003](0003-presupuesto.md)) se repetía solo cada mes y lo no gastado se perdía de vista. Daniel quiso
que se pregunte al empezar el mes, que lo que no se gaste en un lugar se acumule como ahorro y que la app recomiende
cuánto dar a cada uno.

## Decisión

- **Al empezar el mes se pregunta**, con la cantidad del anterior ya puesta. Mientras no se conteste vale la anterior: nadie
  se queda sin cuentas por no contestar.
- **Se guarda el presupuesto de cada mes, no el ahorro** (V17). Lo ahorrado se calcula al mirarlo, con lo que le tocaba a
  cada lugar y lo que gastó: hay un solo sitio con la verdad. No hay tareas programadas: el mes se cierra al abrir el
  presupuesto.
- **La recomendación es una cuenta, no una predicción**: el gasto mensual de cada lugar en los últimos meses y, donde aún
  no hay, lo que valen sus cosas. Lo que no se reparte queda en lo común. Nunca se aplica sola.

## Consecuencias

- V17 añade columnas y una tabla. El ahorro empieza a contar desde el mes en que se instala.
- Corregir una compra de un mes pasado corrige también lo ahorrado.
