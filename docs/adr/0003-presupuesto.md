# ADR-0003: Presupuesto mensual dentro de Almacén

- Estado: aceptado; ampliado por el [ADR-0017](0017-presupuesto-que-se-confirma-y-ahorra.md)
- Fecha: 2026-12-26

## Contexto

Una casa quiere saber cuánto lleva gastado este mes, cuánto le queda y si le llega para la lista de compras, en total y
por lugares. Las compras y sus importes ya están en Almacén.

## Decisión

- **Vive en Almacén**, no en una app de finanzas: comprar y gastar es un solo paso y no puede quedar a medias.
- **Nada se guarda sumado.** Las cuentas salen de las compras y los gastos cada vez que se consultan: corregir un importe
  las corrige solas.
- **Un importe al mes por espacio, con reparto opcional por porcentajes enteros.** Lo que no se reparte es común, y de
  ahí gastan los lugares sin parte propia. Los céntimos que no se pueden repartir quedan en lo común.
- **Lo que sobra no pasa al mes siguiente** y solo existe el presupuesto actual: de los meses pasados se ve el gasto.
- **Los propietarios lo fijan; cualquier miembro lo ve y apunta gastos.** Avisa, nunca bloquea.
- **El gasto se une al lugar por su nombre**, como el resto de la app. Al renombrar o juntar lugares, lo gastado los
  sigue; al borrar uno sin destino, pasa a lo común.
- **El mes es el de la casa** (`HOMETOOLS_TIME_ZONE`), no el de UTC: una compra a las 00:30 del día 1 es del mes nuevo.
- **Los gastos fijos se restan primero** (pedido por Daniel el 2026-12-27). «Para comida y productos» es el presupuesto
  menos los recurrentes del mes, cobrados o no; «Gastado» y «Te queda» se miden contra esa cifra. El reparto por
  lugares sigue saliendo del importe completo.
- **Un gasto suelto puede ser un capricho o extra**, como comer fuera. Va en su propio apartado y cuenta como gastado.
- **La media usa los tres meses completos anteriores**, sin contar los que hubo antes del primer gasto.

## Consecuencias

- Lo comprado sin importe no cuenta. La pantalla dice cuántas compras faltan y se pueden completar en «Comprado».
- Una sola zona horaria para toda la instalación. Si hay casas en otras zonas, tendrá que ser un dato del espacio.
